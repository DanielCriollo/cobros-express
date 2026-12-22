import { BadRequestException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';
import { HOY_SQL, paginacion, patron } from '../comun/paginacion.js';

const ESTADOS = ['activa', 'en_mora', 'pagada', 'castigada', 'anulada'];
const ORDENES: Record<string, string> = {
  mora: 'dias_mora DESC NULLS LAST, saldo DESC',
  saldo: 'saldo DESC',
  cliente: 'cliente',
  reciente: 'c.creado_en DESC',
};

@Controller('cuentas')
@UseGuards(SesionGuard)
export class CuentasController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/cuentas?buscar=&estado=&cobrador=&zona=&orden=&pagina=&por_pagina=  (oficina)
   * Cartera: cada venta con su saldo, lo vencido, días de mora y último pago.
   */
  @Get()
  async listar(
    @SesionActual() s: Sesion,
    @Query('buscar') buscar?: string,
    @Query('estado') estado?: string,
    @Query('cobrador') cobrador?: string,
    @Query('zona') zona?: string,
    @Query('orden') orden?: string,
    @Query('pagina') pagina?: string,
    @Query('por_pagina') porPagina?: string,
  ) {
    exigirOficina(s);
    if (estado && !ESTADOS.includes(estado)) throw new BadRequestException('estado no válido');
    const pag = paginacion(pagina, porPagina);
    const params = [estado || null, cobrador || null, zona || null, patron(buscar)];
    const filtros = `($1::text IS NULL OR c.estado = $1)
      AND ($2::uuid IS NULL OR c.cobrador_id = $2::uuid)
      AND ($3::uuid IS NULL OR c.zona_id = $3::uuid)
      AND ($4::text IS NULL OR cl.nombres || ' ' || cl.apellidos ILIKE $4 OR cl.numero_documento ILIKE $4
           OR c.numero ILIKE $4 OR c.descripcion ILIKE $4 OR cl.telefono ILIKE $4)`;
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [tot] } = await db.query(
        `SELECT count(*)::int AS n FROM cuenta_por_cobrar c JOIN cliente cl ON cl.id = c.cliente_id WHERE ${filtros}`, params);
      const { rows } = await db.query(
        `SELECT c.id, c.numero, c.descripcion AS producto, c.estado, c.frecuencia, c.valor_total::float8 AS valor_total,
                c.valor_cuota::float8 AS valor_cuota, c.numero_cuotas, c.creado_en::date::text AS fecha_venta,
                cl.id AS cliente_id, cl.nombres || ' ' || cl.apellidos AS cliente, cl.numero_documento AS documento,
                cl.telefono, cl.barrio, z.nombre AS zona, u.nombre AS cobrador,
                q.saldo, q.vencido, q.cuotas_pagadas, q.dias_mora, q.proxima,
                (SELECT max(p.recibido_en) FROM pago p WHERE p.cuenta_id = c.id AND p.estado = 'valido') AS ultimo_pago
         FROM cuenta_por_cobrar c
         JOIN cliente cl ON cl.id = c.cliente_id
         LEFT JOIN zona z ON z.id = c.zona_id
         LEFT JOIN usuario u ON u.id = c.cobrador_id
         CROSS JOIN LATERAL (
           SELECT coalesce(sum(valor - valor_pagado), 0)::float8 AS saldo,
                  coalesce(sum(valor - valor_pagado) FILTER (WHERE fecha_vencimiento < ${HOY_SQL}), 0)::float8 AS vencido,
                  count(*) FILTER (WHERE estado = 'pagada')::int AS cuotas_pagadas,
                  (${HOY_SQL} - min(fecha_vencimiento) FILTER (WHERE estado <> 'pagada' AND fecha_vencimiento < ${HOY_SQL}))::int AS dias_mora,
                  min(fecha_vencimiento) FILTER (WHERE estado <> 'pagada' AND fecha_vencimiento >= ${HOY_SQL})::text AS proxima
           FROM cuota WHERE cuenta_id = c.id) q
         WHERE ${filtros}
         ORDER BY ${ORDENES[orden ?? ''] ?? ORDENES.mora}
         LIMIT $5 OFFSET $6`,
        [...params, pag.limite, pag.desplazamiento],
      );
      return { pagina: pag.pagina, por_pagina: pag.por_pagina, total_filas: tot.n, filas: rows };
    });
  }

  /** GET /api/cuentas/:id  (oficina) — ficha: cliente, plan de cuotas, pagos y visitas. */
  @Get(':id')
  async ficha(@SesionActual() s: Sesion, @Param('id', ParseUUIDPipe) id: string) {
    exigirOficina(s);
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [cuenta] } = await db.query(
        `SELECT c.id, c.numero, c.descripcion AS producto, c.estado, c.frecuencia, c.valor_total::float8 AS valor_total,
                c.cuota_inicial::float8 AS cuota_inicial, c.valor_cuota::float8 AS valor_cuota, c.numero_cuotas,
                c.creado_en::date::text AS fecha_venta, u.nombre AS cobrador, z.nombre AS zona,
                cl.nombres || ' ' || cl.apellidos AS cliente, cl.tipo_documento, cl.numero_documento AS documento,
                cl.telefono, cl.direccion, cl.barrio, cl.ciudad, cl.referencia_ubicacion,
                cl.referencia_nombre, cl.referencia_telefono,
                ST_Y(cl.ubicacion::geometry) AS lat, ST_X(cl.ubicacion::geometry) AS lon
         FROM cuenta_por_cobrar c JOIN cliente cl ON cl.id = c.cliente_id
         LEFT JOIN usuario u ON u.id = c.cobrador_id LEFT JOIN zona z ON z.id = c.zona_id
         WHERE c.id = $1`, [id]);
      if (!cuenta) throw new NotFoundException('Cuenta no encontrada');
      const { rows: cuotas } = await db.query(
        `SELECT numero, fecha_vencimiento::text AS vence, valor::float8 AS valor, valor_pagado::float8 AS pagado, estado
         FROM cuota WHERE cuenta_id = $1 ORDER BY numero`, [id]);
      const { rows: pagos } = await db.query(
        `SELECT p.id, p.numero_recibo, p.valor::float8 AS valor, p.recibido_en, p.estado, p.motivo_anulacion,
                p.evidencia_url IS NOT NULL AS con_evidencia, u.nombre AS cobrador, p.cierre_id IS NOT NULL AS cerrado
         FROM pago p JOIN usuario u ON u.id = p.cobrador_id WHERE p.cuenta_id = $1 ORDER BY p.recibido_en DESC`, [id]);
      const { rows: visitas } = await db.query(
        `SELECT v.id, v.registrada_en, v.resultado, v.nota, v.promesa_fecha::text AS promesa_fecha, u.nombre AS cobrador
         FROM visita v JOIN tarea_cobro t ON t.id = v.tarea_id JOIN usuario u ON u.id = v.cobrador_id
         WHERE t.cuenta_id = $1 ORDER BY v.registrada_en DESC LIMIT 50`, [id]);
      return { ...cuenta, cuotas, pagos, visitas };
    });
  }
}
