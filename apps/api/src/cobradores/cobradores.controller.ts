import { Controller, Get, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';
import { HOY_SQL } from '../comun/paginacion.js';

@Controller()
@UseGuards(SesionGuard)
export class CobradoresController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/cobradores  (oficina)
   * Equipo de cobro con su zona, cartera asignada y desempeño de los últimos 30 días.
   */
  @Get('cobradores')
  async listar(@SesionActual() s: Sesion) {
    exigirOficina(s);
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows } = await db.query(
        `SELECT u.id, u.nombre, u.email, u.telefono, u.prefijo_recibo, u.activo,
                (SELECT string_agg(z.nombre, ', ') FROM usuario_zona uz JOIN zona z ON z.id = uz.zona_id WHERE uz.usuario_id = u.id) AS zonas,
                (SELECT count(*)::int FROM cuenta_por_cobrar c WHERE c.cobrador_id = u.id AND c.estado IN ('activa', 'en_mora')) AS cuentas,
                (SELECT count(*)::int FROM cuenta_por_cobrar c WHERE c.cobrador_id = u.id AND c.estado = 'en_mora') AS en_mora,
                (SELECT coalesce(sum(q.valor - q.valor_pagado), 0)::float8 FROM cuota q JOIN cuenta_por_cobrar c ON c.id = q.cuenta_id
                 WHERE c.cobrador_id = u.id AND c.estado IN ('activa', 'en_mora')) AS saldo,
                (SELECT coalesce(sum(p.valor), 0)::float8 FROM pago p WHERE p.cobrador_id = u.id AND p.estado = 'valido'
                 AND p.recibido_en >= now() - interval '30 days') AS recaudo_30d,
                (SELECT count(*)::int FROM visita v WHERE v.cobrador_id = u.id AND v.registrada_en >= now() - interval '30 days') AS visitas_30d,
                (SELECT count(*)::int FROM tarea_cobro t WHERE t.cobrador_id = u.id AND t.fecha > ${HOY_SQL} - 30 AND t.fecha <= ${HOY_SQL}
                 AND t.estado IN ('cobrado', 'abono')) AS con_pago_30d,
                (SELECT count(*)::int FROM tarea_cobro t WHERE t.cobrador_id = u.id AND t.fecha > ${HOY_SQL} - 30 AND t.fecha <= ${HOY_SQL}) AS tareas_30d,
                (SELECT coalesce(sum(ci.diferencia), 0)::float8 FROM cierre_caja ci WHERE ci.cobrador_id = u.id AND ci.fecha > ${HOY_SQL} - 30) AS diferencias_30d,
                (SELECT max(registrada_en) FROM posicion WHERE cobrador_id = u.id) AS ultima_senal,
                (SELECT a.motivo FROM ausencia a WHERE a.cobrador_id = u.id AND ${HOY_SQL} BETWEEN a.desde AND a.hasta LIMIT 1) AS ausencia_hoy
         FROM usuario u WHERE u.rol = 'cobrador' ORDER BY u.nombre`,
      );
      return rows;
    });
  }

  /** GET /api/zonas  (oficina) — para los filtros. */
  @Get('zonas')
  async zonas(@SesionActual() s: Sesion) {
    exigirOficina(s);
    return this.db.conEmpresa(s.empresaId, async (db) => (await db.query('SELECT id, nombre FROM zona ORDER BY nombre')).rows);
  }
}
