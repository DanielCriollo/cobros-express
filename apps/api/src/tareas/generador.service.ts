import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DbService } from '../db/db.service.js';

const HORA_INICIO = 4; // desde las 4 a. m. de Bogotá se arma la ruta del día
const CADA_MS = 30 * 60_000;

/**
 * Arma la ruta de cada día: al arrancar y cada 30 minutos llama a generar_tareas_del_dia(),
 * que es idempotente (no duplica tareas). Así la ruta existe aunque nadie la cree a mano.
 */
@Injectable()
export class GeneradorTareas implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('GeneradorTareas');
  private temporizador?: NodeJS.Timeout;

  constructor(private readonly db: DbService) {}

  onApplicationBootstrap() {
    this.correr();
    this.temporizador = setInterval(() => this.correr(), CADA_MS);
  }

  onModuleDestroy() {
    clearInterval(this.temporizador);
  }

  async correr() {
    const hora = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }));
    if (hora < HORA_INICIO) return;
    try {
      const { rows: [r] } = await this.db.pool.query<{ n: number }>('SELECT generar_tareas_del_dia() AS n');
      if (r.n > 0) this.log.log(`Ruta del día: ${r.n} tareas nuevas`);
    } catch (e) {
      this.log.error(`No se pudo generar la ruta del día: ${(e as Error).message}`);
    }
  }
}
