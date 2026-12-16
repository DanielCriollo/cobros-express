import { Controller, Get, UseGuards } from '@nestjs/common';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard } from '../auth/sesion.js';

@Controller('yo')
@UseGuards(SesionGuard)
export class YoController {
  constructor(private readonly db: DbService) {}

  /**
   * GET /api/yo — datos que la app necesita para trabajar sin señal:
   * empresa (para el recibo), prefijo y último consecutivo de recibo del cobrador.
   */
  @Get()
  async yo(@SesionActual() s: Sesion) {
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rows: [u] } = await db.query(
        `SELECT u.id, u.nombre, u.rol, u.prefijo_recibo,
                greatest(u.ultimo_recibo, coalesce((
                  SELECT max(nullif(split_part(p.numero_recibo, '-', 2), '')::int)
                  FROM pago p WHERE p.cobrador_id = u.id), 0)) AS ultimo_recibo,
                e.nombre AS empresa, e.nit, e.config
         FROM usuario u JOIN empresa e ON e.id = u.empresa_id
         WHERE u.id = $1`,
        [s.sub],
      );
      return {
        id: u.id,
        nombre: u.nombre,
        rol: u.rol,
        prefijo_recibo: u.prefijo_recibo ?? 'R',
        ultimo_recibo: Number(u.ultimo_recibo),
        empresa: { nombre: u.empresa, nit: u.nit, config: u.config },
      };
    });
  }
}
