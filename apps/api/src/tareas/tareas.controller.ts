import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';
import { HOY_SQL, paginacion, patron, validarFecha } from '../comun/paginacion.js';

const ESTADOS = ['pendiente', 'en_camino', 'cobrado', 'abono', 'no_pago', 'promesa', 'cancelada'];

const COLUMNAS = `
  t.id, t.fecha::text AS fecha, t.tipo, t.estado, t.prioridad, t.orden, t.valor_esperado::float8 AS valor_esperado,
  u.id AS cobrador_id, u.nombre AS cobrador,
  c.nombres || ' ' || c.apellidos AS cliente, c.telefono, c.direccion, c.barrio,
  ST_Y(c.ubicacion::geometry) AS lat, ST_X(c.ubicacion::geometry) AS lon,
  c.numero_documento AS documento,
  t.cuenta_id, cta.numero AS cuenta, cta.descripcion AS producto, cta.valor_cuota::float8 AS valor_cuota,
  (SELECT coalesce(sum(q.valor - q.valor_pagado), 0)::float8 FROM cuota q WHERE q.cuenta_id = t.cuenta_id) AS saldo,
  (SELECT coalesce(sum(p.valor), 0)::float8 FROM visita v JOIN pago p ON p.visita_id = v.id AND p.estado = 'valido'
   WHERE v.tarea_id = t.id) AS recaudado,
  t.nota`;

@Controller('tareas')
@UseGuards(SesionGuard)
export class TareasController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/tareas/hoy
   * El cobrador ve solo sus tareas; admin y supervisor ven todas (o las de ?cobrador=<id>).
   */
  @Get('hoy')
  async hoy(@SesionActual() s: Sesion, @Query('cobrador') cobrador?: string) {
    const filtro = s.rol === 'cobrador' ? s.sub : cobrador ?? null;
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows } = await db.query(
        `SELECT ${COLUMNAS}
         FROM tarea_cobro t
         JOIN cliente c ON c.id = t.cliente_id
         LEFT JOIN usuario u ON u.id = t.cobrador_id
         LEFT JOIN cuenta_por_cobrar cta ON cta.id = t.cuenta_id
         WHERE t.fecha = ${HOY_SQL}
           AND ($1::uuid IS NULL OR t.cobrador_id = $1::uuid)
         ORDER BY u.nombre NULLS FIRST, t.prioridad DESC, t.orden NULLS LAST, c.barrio`,
        [filtro],
      );
      return rows;
    });
  }

  /**
   * GET /api/tareas/agenda  (cobrador)
   * Visitas programadas para los próximos 7 días, por día: cuántas y cuánto se espera cobrar.
   */
  @Get('agenda')
  async agenda(@SesionActual() s: Sesion) {
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows } = await db.query(
        `SELECT t.fecha::text AS fecha, count(*)::int AS tareas, coalesce(sum(t.valor_esperado), 0)::float8 AS esperado
         FROM tarea_cobro t
         WHERE t.fecha > ${HOY_SQL} AND t.fecha <= ${HOY_SQL} + 7
           AND ($1::uuid IS NULL OR t.cobrador_id = $1::uuid)
         GROUP BY t.fecha ORDER BY t.fecha`,
        [s.rol === 'cobrador' ? s.sub : null],
      );
      return rows;
    });
  }

  /**
   * GET /api/tareas?fecha=&cobrador=&estado=&buscar=&pagina=&por_pagina=  (oficina)
   * Tareas de cualquier día (pasado, hoy o futuro), paginadas, con el resumen del día filtrado.
   */
  @Get()
  async listar(
    @SesionActual() s: Sesion,
    @Query('fecha') fecha?: string,
    @Query('cobrador') cobrador?: string,
    @Query('estado') estado?: string,
    @Query('buscar') buscar?: string,
    @Query('pagina') pagina?: string,
    @Query('por_pagina') porPagina?: string,
  ) {
    exigirOficina(s);
    const dia = validarFecha(fecha);
    if (estado && estado !== 'hechas' && !ESTADOS.includes(estado)) throw new BadRequestException('estado no válido');
    const pag = paginacion(pagina, porPagina);
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const filtros = `
        t.fecha = coalesce($1::date, ${HOY_SQL})
        AND ($2::uuid IS NULL OR t.cobrador_id = $2::uuid)
        AND ($3::text IS NULL OR c.nombres || ' ' || c.apellidos ILIKE $3 OR c.numero_documento ILIKE $3
             OR c.direccion ILIKE $3 OR c.barrio ILIKE $3 OR cta.numero ILIKE $3)`;
      const filtroEstado = `($4::text IS NULL OR t.estado = $4 OR ($4 = 'hechas' AND t.estado NOT IN ('pendiente', 'en_camino')))`;
      const desde = `FROM tarea_cobro t
         JOIN cliente c ON c.id = t.cliente_id
         LEFT JOIN usuario u ON u.id = t.cobrador_id
         LEFT JOIN cuenta_por_cobrar cta ON cta.id = t.cuenta_id`;
      const params = [dia, cobrador || null, patron(buscar)];
      const conEstado = [...params, estado || null];
      const { rows: [resumen] } = await db.query(
        `SELECT coalesce($1::date, ${HOY_SQL})::text AS fecha, count(*)::int AS total,
                count(*) FILTER (WHERE t.estado NOT IN ('pendiente', 'en_camino'))::int AS visitadas,
                count(*) FILTER (WHERE t.estado IN ('cobrado', 'abono'))::int AS con_pago,
                count(*) FILTER (WHERE t.prioridad > 0)::int AS en_mora,
                coalesce(sum(t.valor_esperado), 0)::float8 AS esperado,
                coalesce(sum((SELECT sum(p.valor) FROM visita v JOIN pago p ON p.visita_id = v.id AND p.estado = 'valido'
                              WHERE v.tarea_id = t.id)), 0)::float8 AS recaudado
         ${desde}
         WHERE ${filtros}`,
        params,
      );
      const { rows: porEstado } = await db.query(
        `SELECT t.estado, count(*)::int AS n ${desde} WHERE ${filtros} GROUP BY t.estado`, params);
      const { rows: [{ n }] } = await db.query(
        `SELECT count(*)::int AS n ${desde} WHERE ${filtros} AND ${filtroEstado}`, conEstado);
      const { rows } = await db.query(
        `SELECT ${COLUMNAS} ${desde} WHERE ${filtros} AND ${filtroEstado}
         ORDER BY u.nombre NULLS FIRST, t.orden NULLS LAST, t.prioridad DESC, c.barrio
         LIMIT $5 OFFSET $6`,
        [...conEstado, pag.limite, pag.desplazamiento],
      );
      resumen.por_estado = Object.fromEntries(porEstado.map((r) => [r.estado, r.n]));
      return { ...resumen, pagina: pag.pagina, por_pagina: pag.por_pagina, total_filas: n, filas: rows };
    });
  }
}
