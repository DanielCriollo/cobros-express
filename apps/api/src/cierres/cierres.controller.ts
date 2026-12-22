import {
  BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Query,
  UseGuards,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';
import { paginacion, patron, validarFecha } from '../comun/paginacion.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const hoySql = `(now() AT TIME ZONE 'America/Bogota')::date`;

/** Pagos en efectivo válidos de un cobrador en un día (hora de Bogotá). */
async function pagosDelDia(db: PoolClient, cobradorId: string | null, fecha: string) {
  const { rows } = await db.query(
    `SELECT p.id, p.cobrador_id, p.numero_recibo, p.valor::int AS valor, p.recibido_en, p.cierre_id,
            p.evidencia_url IS NOT NULL AS con_evidencia,
            c.nombres || ' ' || c.apellidos AS cliente, cta.numero AS cuenta
     FROM pago p
     JOIN cuenta_por_cobrar cta ON cta.id = p.cuenta_id
     JOIN cliente c ON c.id = cta.cliente_id
     WHERE p.estado = 'valido' AND p.medio = 'efectivo'
       AND (p.recibido_en AT TIME ZONE 'America/Bogota')::date = $1::date
       AND ($2::uuid IS NULL OR p.cobrador_id = $2::uuid)
     ORDER BY p.recibido_en`,
    [fecha, cobradorId],
  );
  return rows;
}

@Controller('cierres')
@UseGuards(SesionGuard)
export class CierresController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/cierres?fecha=AAAA-MM-DD  (oficina)
   * Por cada cobrador: recibos del día, total en efectivo y el cierre si ya se hizo.
   */
  @Get()
  async delDia(@SesionActual() s: Sesion, @Query('fecha') fecha?: string) {
    exigirOficina(s);
    if (fecha && !FECHA.test(fecha)) throw new BadRequestException('fecha debe ser AAAA-MM-DD');
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [{ dia }] } = await db.query(`SELECT coalesce($1::date, ${hoySql})::text AS dia`, [fecha ?? null]);
      const { rows: cobradores } = await db.query(
        `SELECT u.id, u.nombre,
                (SELECT max(registrada_en) FROM posicion WHERE cobrador_id = u.id) AS ultima_senal,
                (SELECT max(sincronizada_en) FROM visita WHERE cobrador_id = u.id) AS ultima_sincronizacion
         FROM usuario u WHERE u.rol = 'cobrador' AND u.activo ORDER BY u.nombre`,
      );
      const pagos = await pagosDelDia(db, null, dia);
      const { rows: cierres } = await db.query(
        `SELECT ci.id, ci.cobrador_id, ci.total_esperado::int AS total_esperado, ci.total_entregado::int AS total_entregado,
                ci.diferencia::int AS diferencia, ci.nota, ci.creado_en, u.nombre AS recibido_por
         FROM cierre_caja ci JOIN usuario u ON u.id = ci.recibido_por WHERE ci.fecha = $1::date`,
        [dia],
      );
      return {
        fecha: dia,
        cobradores: cobradores.map((c) => {
          const suyos = pagos.filter((p) => p.cobrador_id === c.id);
          return {
            ...c,
            recibos: suyos,
            total_efectivo: suyos.reduce((t, p) => t + p.valor, 0),
            sin_cerrar: suyos.filter((p) => !p.cierre_id).reduce((t, p) => t + p.valor, 0),
            cierre: cierres.find((ci) => ci.cobrador_id === c.id) ?? null,
          };
        }),
      };
    });
  }

  /**
   * POST /api/cierres  (oficina)  { cobrador_id, fecha, total_entregado, nota? }
   * Guarda lo que el cobrador entregó en oficina contra lo registrado, y marca esos pagos como cerrados.
   */
  @Post()
  async cerrar(
    @SesionActual() s: Sesion,
    @Body() dto: { cobrador_id: string; fecha: string; total_entregado: number; nota?: string },
  ) {
    exigirOficina(s);
    if (!dto?.cobrador_id || !FECHA.test(dto.fecha ?? '')) throw new BadRequestException('Faltan cobrador_id o fecha');
    if (!Number.isInteger(dto.total_entregado) || dto.total_entregado < 0) {
      throw new BadRequestException('total_entregado debe ser un entero mayor o igual a 0');
    }
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rowCount: existe } = await db.query(
        'SELECT 1 FROM cierre_caja WHERE cobrador_id = $1 AND fecha = $2::date', [dto.cobrador_id, dto.fecha]);
      if (existe) throw new ConflictException('Ese cobrador ya tiene cierre para ese día');
      const pagos = (await pagosDelDia(db, dto.cobrador_id, dto.fecha)).filter((p) => !p.cierre_id);
      const esperado = pagos.reduce((t, p) => t + p.valor, 0);
      const { rows: [cierre] } = await db.query(
        `INSERT INTO cierre_caja (empresa_id, cobrador_id, fecha, total_esperado, total_entregado, recibido_por, nota)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, total_esperado::int AS total_esperado, total_entregado::int AS total_entregado, diferencia::int AS diferencia`,
        [s.empresaId, dto.cobrador_id, dto.fecha, esperado, dto.total_entregado, s.sub, dto.nota ?? null],
      );
      if (pagos.length) {
        await db.query('UPDATE pago SET cierre_id = $1 WHERE id = ANY($2::uuid[])', [cierre.id, pagos.map((p) => p.id)]);
      }
      await db.query(
        `INSERT INTO auditoria (empresa_id, usuario_id, accion, entidad, entidad_id, despues)
         VALUES ($1, $2, 'cierre_caja', 'cierre_caja', $3, $4)`,
        [s.empresaId, s.sub, cierre.id, { ...cierre, pagos: pagos.length }],
      );
      return { ...cierre, pagos: pagos.length };
    });
  }

  /** GET /api/cierres/mi-dia  (cobrador) — lo que debe entregar hoy en oficina */
  @Get('mi-dia')
  async miDia(@SesionActual() s: Sesion) {
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [{ dia }] } = await db.query(`SELECT ${hoySql}::text AS dia`);
      const pagos = await pagosDelDia(db, s.sub, dia);
      const { rows: [cierre] } = await db.query(
        `SELECT total_esperado::int AS total_esperado, total_entregado::int AS total_entregado, diferencia::int AS diferencia
         FROM cierre_caja WHERE cobrador_id = $1 AND fecha = $2::date`, [s.sub, dia]);
      return { fecha: dia, recibos: pagos, total_efectivo: pagos.reduce((t, p) => t + p.valor, 0), cierre: cierre ?? null };
    });
  }
}

@Controller('pagos')
@UseGuards(SesionGuard)
export class PagosController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/pagos?desde=&hasta=&cobrador=&estado=&buscar=&pagina=&por_pagina=  (oficina)
   * Libro de recibos: todos los pagos del rango (por defecto, los últimos 30 días), paginados.
   */
  @Get()
  async listar(
    @SesionActual() s: Sesion,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('cobrador') cobrador?: string,
    @Query('estado') estado?: string,
    @Query('buscar') buscar?: string,
    @Query('pagina') pagina?: string,
    @Query('por_pagina') porPagina?: string,
  ) {
    exigirOficina(s);
    if (estado && !['valido', 'anulado'].includes(estado)) throw new BadRequestException('estado no válido');
    const pag = paginacion(pagina, porPagina);
    const params = [validarFecha(desde, 'desde'), validarFecha(hasta, 'hasta'), cobrador || null, estado || null, patron(buscar)];
    const dia = `(p.recibido_en AT TIME ZONE 'America/Bogota')::date`;
    const filtros = `${dia} >= coalesce($1::date, ${hoySql} - 29) AND ${dia} <= coalesce($2::date, ${hoySql})
      AND ($3::uuid IS NULL OR p.cobrador_id = $3::uuid)
      AND ($4::text IS NULL OR p.estado = $4)
      AND ($5::text IS NULL OR p.numero_recibo ILIKE $5 OR c.nombres || ' ' || c.apellidos ILIKE $5
           OR c.numero_documento ILIKE $5 OR cta.numero ILIKE $5)`;
    const desdeSql = `FROM pago p JOIN cuenta_por_cobrar cta ON cta.id = p.cuenta_id JOIN cliente c ON c.id = cta.cliente_id
      JOIN usuario u ON u.id = p.cobrador_id`;
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [tot] } = await db.query(
        `SELECT count(*)::int AS n, coalesce(sum(p.valor) FILTER (WHERE p.estado = 'valido'), 0)::float8 AS total,
                count(*) FILTER (WHERE p.estado = 'anulado')::int AS anulados
         ${desdeSql} WHERE ${filtros}`, params);
      const { rows } = await db.query(
        `SELECT p.id, p.numero_recibo, p.valor::float8 AS valor, p.recibido_en, p.estado, p.motivo_anulacion,
                p.evidencia_url IS NOT NULL AS con_evidencia, p.cierre_id IS NOT NULL AS cerrado,
                u.nombre AS cobrador, cta.id AS cuenta_id, cta.numero AS cuenta, cta.descripcion AS producto,
                c.nombres || ' ' || c.apellidos AS cliente, c.numero_documento AS documento
         ${desdeSql} WHERE ${filtros}
         ORDER BY p.recibido_en DESC LIMIT $6 OFFSET $7`,
        [...params, pag.limite, pag.desplazamiento],
      );
      return { pagina: pag.pagina, por_pagina: pag.por_pagina, total_filas: tot.n, total_valor: tot.total,
        anulados: tot.anulados, filas: rows };
    });
  }

  /**
   * POST /api/pagos/:id/anular  (oficina)  { motivo }
   * El pago no se borra: queda anulado, se devuelve el valor a las cuotas y se registra en auditoría.
   * No se puede anular un pago que ya entró en un cierre de caja.
   */
  @Post(':id/anular')
  async anular(@SesionActual() s: Sesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: { motivo?: string }) {
    exigirOficina(s);
    const motivo = dto?.motivo?.trim();
    if (!motivo) throw new BadRequestException('Escribe el motivo de la anulación');
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [p] } = await db.query(
        `SELECT id, cuenta_id, estado, cierre_id, valor::int AS valor, numero_recibo FROM pago WHERE id = $1 FOR UPDATE`, [id]);
      if (!p) throw new NotFoundException('El pago no existe');
      if (p.estado === 'anulado') throw new ConflictException('El pago ya estaba anulado');
      if (p.cierre_id) throw new ConflictException('El pago ya está en un cierre de caja');
      const { rows: apps } = await db.query('SELECT cuota_id, valor::int AS valor FROM pago_aplicacion WHERE pago_id = $1', [id]);
      for (const a of apps) {
        await db.query(
          `UPDATE cuota SET valor_pagado = valor_pagado - $1,
             estado = CASE
               WHEN valor_pagado - $1 > 0 THEN 'parcial'
               WHEN fecha_vencimiento < (now() AT TIME ZONE 'America/Bogota')::date THEN 'vencida'
               ELSE 'pendiente' END
           WHERE id = $2`,
          [a.valor, a.cuota_id],
        );
      }
      await db.query(
        `UPDATE cuenta_por_cobrar SET estado = CASE
           WHEN EXISTS (SELECT 1 FROM cuota WHERE cuenta_id = $1 AND estado <> 'pagada'
                        AND fecha_vencimiento < (now() AT TIME ZONE 'America/Bogota')::date) THEN 'en_mora'
           ELSE 'activa' END
         WHERE id = $1`,
        [p.cuenta_id],
      );
      await db.query(
        `UPDATE pago SET estado = 'anulado', anulado_por = $1, motivo_anulacion = $2 WHERE id = $3`,
        [s.sub, motivo, id],
      );
      // Si la tarea ya no tiene pagos válidos, vuelve a quedar pendiente
      await db.query(
        `UPDATE tarea_cobro t SET estado = 'pendiente', actualizado_en = now()
         FROM visita v, pago p
         WHERE p.id = $1 AND v.id = p.visita_id AND t.id = v.tarea_id
           AND NOT EXISTS (SELECT 1 FROM visita v2 JOIN pago p2 ON p2.visita_id = v2.id
                           WHERE v2.tarea_id = t.id AND p2.estado = 'valido')`,
        [id],
      );
      await db.query(
        `INSERT INTO auditoria (empresa_id, usuario_id, accion, entidad, entidad_id, antes, despues)
         VALUES ($1, $2, 'anular_pago', 'pago', $3, $4, $5)`,
        [s.empresaId, s.sub, id, { estado: 'valido', valor: p.valor, recibo: p.numero_recibo }, { estado: 'anulado', motivo }],
      );
      return { ok: true };
    });
  }
}
