import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard } from '../auth/sesion.js';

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
        `SELECT t.id, t.tipo, t.estado, t.prioridad, t.orden, t.valor_esperado::int AS valor_esperado,
                u.id AS cobrador_id, u.nombre AS cobrador,
                c.nombres || ' ' || c.apellidos AS cliente, c.telefono, c.direccion, c.barrio,
                ST_Y(c.ubicacion::geometry) AS lat, ST_X(c.ubicacion::geometry) AS lon,
                c.numero_documento AS documento,
                t.cuenta_id, cta.numero AS cuenta, cta.descripcion AS producto, cta.valor_cuota::int AS valor_cuota,
                (SELECT coalesce(sum(q.valor - q.valor_pagado), 0)::int FROM cuota q WHERE q.cuenta_id = t.cuenta_id) AS saldo,
                (SELECT coalesce(sum(p.valor), 0)::int FROM visita v JOIN pago p ON p.visita_id = v.id AND p.estado = 'valido'
                 WHERE v.tarea_id = t.id) AS recaudado,
                t.nota
         FROM tarea_cobro t
         JOIN cliente c ON c.id = t.cliente_id
         LEFT JOIN usuario u ON u.id = t.cobrador_id
         LEFT JOIN cuenta_por_cobrar cta ON cta.id = t.cuenta_id
         WHERE t.fecha = (now() AT TIME ZONE 'America/Bogota')::date
           AND ($1::uuid IS NULL OR t.cobrador_id = $1::uuid)
         ORDER BY u.nombre NULLS FIRST, t.prioridad DESC, t.orden NULLS LAST, c.barrio`,
        [filtro],
      );
      return rows;
    });
  }
}
