import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard, exigirOficina } from '../auth/sesion.js';

interface PosicionDto {
  registrada_en: string;
  lat: number;
  lon: number;
  precision_m?: number | null;
  bateria?: number | null;
}

@Controller('posiciones')
@UseGuards(SesionGuard)
export class PosicionesController {
  constructor(private readonly db: DbService) {}

  /** POST /api/posiciones  — lote de posiciones del teléfono del cobrador (máximo 500 por envío) */
  @Post()
  async recibir(@SesionActual() s: Sesion, @Body() lote: PosicionDto[]) {
    if (!Array.isArray(lote) || lote.length > 500) throw new BadRequestException('Se espera una lista de hasta 500 posiciones');
    const validas = lote.filter((p) =>
      Number.isFinite(p?.lat) && Number.isFinite(p?.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180
      && !Number.isNaN(Date.parse(p.registrada_en)));
    if (!validas.length) return { guardadas: 0 };
    await this.db.conEmpresa(s.empresaId, (db) => db.query(
      `INSERT INTO posicion (empresa_id, cobrador_id, registrada_en, ubicacion, precision_m, bateria)
       SELECT $1, $2, x.registrada_en, ST_SetSRID(ST_MakePoint(x.lon, x.lat), 4326)::geography, x.precision_m, x.bateria
       FROM jsonb_to_recordset($3::jsonb)
         AS x(registrada_en timestamptz, lat float8, lon float8, precision_m real, bateria smallint)`,
      [s.empresaId, s.sub, JSON.stringify(validas)],
    ));
    return { guardadas: validas.length };
  }

  /**
   * GET /api/posiciones/ultimas  (oficina)
   * Última posición de hoy de cada cobrador, con su avance del día.
   */
  @Get('ultimas')
  async ultimas(@SesionActual() s: Sesion) {
    exigirOficina(s);
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows } = await db.query(
        `WITH hoy AS (SELECT (now() AT TIME ZONE 'America/Bogota')::date AS d),
         ult AS (
           SELECT DISTINCT ON (p.cobrador_id) p.cobrador_id, p.registrada_en,
                  ST_Y(p.ubicacion::geometry) AS lat, ST_X(p.ubicacion::geometry) AS lon, p.precision_m, p.bateria
           FROM posicion p, hoy
           WHERE (p.registrada_en AT TIME ZONE 'America/Bogota')::date = hoy.d
           ORDER BY p.cobrador_id, p.registrada_en DESC)
         SELECT u.id AS cobrador_id, u.nombre, ult.registrada_en, ult.lat, ult.lon, ult.precision_m, ult.bateria,
                (SELECT count(*) FROM tarea_cobro t, hoy WHERE t.cobrador_id = u.id AND t.fecha = hoy.d)::int AS tareas,
                (SELECT count(*) FROM tarea_cobro t, hoy WHERE t.cobrador_id = u.id AND t.fecha = hoy.d
                   AND t.estado NOT IN ('pendiente', 'en_camino'))::int AS visitadas,
                (SELECT coalesce(sum(p.valor), 0) FROM pago p, hoy WHERE p.cobrador_id = u.id AND p.estado = 'valido'
                   AND (p.recibido_en AT TIME ZONE 'America/Bogota')::date = hoy.d)::int AS recaudado
         FROM usuario u LEFT JOIN ult ON ult.cobrador_id = u.id
         WHERE u.rol = 'cobrador' AND u.activo
         ORDER BY u.nombre`,
      );
      return rows;
    });
  }

  /** GET /api/posiciones/recorrido?cobrador=<id>  (oficina) — recorrido de hoy, en orden */
  @Get('recorrido')
  async recorrido(@SesionActual() s: Sesion, @Query('cobrador') cobrador: string) {
    exigirOficina(s);
    if (!/^[0-9a-f-]{36}$/i.test(cobrador ?? '')) throw new BadRequestException('cobrador debe ser un UUID');
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows } = await db.query(
        `SELECT registrada_en, ST_Y(ubicacion::geometry) AS lat, ST_X(ubicacion::geometry) AS lon
         FROM posicion
         WHERE cobrador_id = $1
           AND (registrada_en AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date
         ORDER BY registrada_en`,
        [cobrador],
      );
      return rows;
    });
  }
}
