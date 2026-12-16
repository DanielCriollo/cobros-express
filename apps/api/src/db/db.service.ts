import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

/**
 * Acceso a PostgreSQL. La API se conecta con el rol "cobros_app", que NO es dueño de las tablas,
 * así que Row Level Security siempre filtra por empresa.
 *
 * Regla: toda consulta de negocio pasa por `conEmpresa`, que abre una transacción y fija
 * `app.empresa_id`. Sin eso, las tablas se ven vacías.
 */
@Injectable()
export class DbService implements OnModuleDestroy {
  readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://cobros_app:cobros_app@localhost:5433/cobros',
    max: 10,
  });

  async conEmpresa<T>(empresaId: string, fn: (db: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.empresa_id', $1, true)`, [empresaId]);
      const resultado = await fn(client);
      await client.query('COMMIT');
      return resultado;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
