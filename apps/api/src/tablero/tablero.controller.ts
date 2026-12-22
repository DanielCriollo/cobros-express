import { Controller, Get, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';
import { HOY_SQL } from '../comun/paginacion.js';

/** Recaudo de pagos válidos agrupado por día de Bogotá. */
const DIA_PAGO = `(p.recibido_en AT TIME ZONE 'America/Bogota')::date`;

@Controller('tablero')
@UseGuards(SesionGuard)
export class TableroController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/tablero  (oficina)
   * Indicadores del día, estado de la cartera, tendencia de 30 días, ranking de cobradores y agenda.
   */
  @Get()
  async tablero(@SesionActual() s: Sesion) {
    exigirOficina(s);
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [hoy] } = await db.query(
        `SELECT ${HOY_SQL}::text AS fecha,
                count(*)::int AS tareas,
                count(*) FILTER (WHERE t.estado NOT IN ('pendiente', 'en_camino'))::int AS visitadas,
                count(*) FILTER (WHERE t.estado IN ('cobrado', 'abono'))::int AS con_pago,
                count(*) FILTER (WHERE t.estado = 'promesa')::int AS promesas,
                coalesce(sum(t.valor_esperado), 0)::float8 AS esperado,
                (SELECT coalesce(sum(p.valor), 0)::float8 FROM pago p WHERE p.estado = 'valido' AND ${DIA_PAGO} = ${HOY_SQL}) AS recaudado,
                (SELECT count(*)::int FROM pago p WHERE p.estado = 'valido' AND ${DIA_PAGO} = ${HOY_SQL}) AS recibos
         FROM tarea_cobro t WHERE t.fecha = ${HOY_SQL}`,
      );
      const { rows: [ayer] } = await db.query(
        `SELECT coalesce(sum(p.valor), 0)::float8 AS recaudado FROM pago p
         WHERE p.estado = 'valido' AND ${DIA_PAGO} = (SELECT max(${DIA_PAGO}) FROM pago p WHERE ${DIA_PAGO} < ${HOY_SQL})`,
      );
      const { rows: [cartera] } = await db.query(
        `SELECT count(DISTINCT c.id)::int AS cuentas_activas,
                count(DISTINCT c.id) FILTER (WHERE c.estado = 'en_mora')::int AS cuentas_en_mora,
                count(DISTINCT c.cliente_id)::int AS clientes,
                coalesce(sum(q.valor - q.valor_pagado), 0)::float8 AS saldo,
                coalesce(sum(q.valor - q.valor_pagado) FILTER (WHERE q.fecha_vencimiento < ${HOY_SQL}), 0)::float8 AS vencido
         FROM cuenta_por_cobrar c JOIN cuota q ON q.cuenta_id = c.id
         WHERE c.estado IN ('activa', 'en_mora')`,
      );
      const { rows: [mes] } = await db.query(
        `SELECT coalesce(sum(p.valor), 0)::float8 AS recaudado, count(*)::int AS recibos
         FROM pago p WHERE p.estado = 'valido' AND ${DIA_PAGO} >= date_trunc('month', ${HOY_SQL})::date`,
      );
      // Tendencia: recaudo y efectividad de los últimos 30 días (sin domingos sin actividad)
      const { rows: serie } = await db.query(
        `SELECT d::date::text AS fecha,
                (SELECT coalesce(sum(p.valor), 0)::float8 FROM pago p WHERE p.estado = 'valido' AND ${DIA_PAGO} = d::date) AS recaudado,
                (SELECT count(*)::int FROM tarea_cobro t WHERE t.fecha = d::date) AS tareas,
                (SELECT count(*)::int FROM tarea_cobro t WHERE t.fecha = d::date AND t.estado IN ('cobrado', 'abono')) AS con_pago
         FROM generate_series(${HOY_SQL} - 29, ${HOY_SQL}, interval '1 day') d
         ORDER BY d`,
      );
      const { rows: cobradores } = await db.query(
        `SELECT u.id, u.nombre, u.prefijo_recibo,
                count(t.id)::int AS tareas,
                count(t.id) FILTER (WHERE t.estado NOT IN ('pendiente', 'en_camino'))::int AS visitadas,
                coalesce(sum(t.valor_esperado), 0)::float8 AS esperado,
                (SELECT coalesce(sum(p.valor), 0)::float8 FROM pago p
                 WHERE p.cobrador_id = u.id AND p.estado = 'valido' AND ${DIA_PAGO} = ${HOY_SQL}) AS recaudado,
                (SELECT max(registrada_en) FROM posicion WHERE cobrador_id = u.id) AS ultima_senal,
                EXISTS (SELECT 1 FROM ausencia a WHERE a.cobrador_id = u.id AND ${HOY_SQL} BETWEEN a.desde AND a.hasta) AS ausente
         FROM usuario u
         LEFT JOIN tarea_cobro t ON t.cobrador_id = u.id AND t.fecha = ${HOY_SQL}
         WHERE u.rol = 'cobrador' AND u.activo
         GROUP BY u.id ORDER BY recaudado DESC, u.nombre`,
      );
      const { rows: resultados } = await db.query(
        `SELECT v.resultado, count(*)::int AS n FROM visita v
         WHERE (v.registrada_en AT TIME ZONE 'America/Bogota')::date > ${HOY_SQL} - 7
         GROUP BY v.resultado ORDER BY n DESC`,
      );
      const { rows: agenda } = await db.query(
        `SELECT t.fecha::text AS fecha, count(*)::int AS tareas, coalesce(sum(t.valor_esperado), 0)::float8 AS esperado
         FROM tarea_cobro t WHERE t.fecha > ${HOY_SQL} AND t.fecha <= ${HOY_SQL} + 7
         GROUP BY t.fecha ORDER BY t.fecha`,
      );
      const { rows: [pendientes] } = await db.query(
        `SELECT count(DISTINCT p.cobrador_id)::int AS cobradores, coalesce(sum(p.valor), 0)::float8 AS valor
         FROM pago p WHERE p.estado = 'valido' AND p.cierre_id IS NULL AND ${DIA_PAGO} < ${HOY_SQL}`,
      );
      return { hoy: { ...hoy, recaudado_ayer: ayer.recaudado }, cartera, mes, serie, cobradores, resultados, agenda,
        cierres_pendientes: pendientes };
    });
  }
}
