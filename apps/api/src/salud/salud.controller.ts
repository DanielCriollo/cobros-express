import { Controller, Get } from '@nestjs/common';
import { DbService } from '../db/db.service.js';

@Controller('salud')
export class SaludController {
  constructor(private readonly db: DbService) {}

  @Get()
  async salud() {
    await this.db.pool.query('SELECT 1');
    return { ok: true, servicio: 'cobros-express-api', hora: new Date().toISOString() };
  }
}
