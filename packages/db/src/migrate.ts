// Aplica las migraciones SQL en orden y crea el rol de la aplicación (sin privilegios de dueño,
// así Row Level Security siempre aplica). Uso: pnpm db:migrate
import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const adminUrl = process.env.DATABASE_ADMIN_URL ?? 'postgres://cobros:cobros@localhost:5433/cobros';
const appPassword = process.env.APP_DB_PASSWORD ?? 'cobros_app';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`);
  const { rows } = await client.query<{ nombre: string }>('SELECT nombre FROM schema_migrations');
  const hechas = new Set(rows.map((r) => r.nombre));
  const archivos = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const f of archivos) {
    if (hechas.has(f)) continue;
    const sql = await readFile(join(dir, f), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (nombre) VALUES ($1)', [f]);
      await client.query('COMMIT');
      console.log(`Aplicada ${f}`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  }
  // Rol de la aplicación
  await client.query(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cobros_app') THEN
      CREATE ROLE cobros_app LOGIN;
    END IF; END $$`);
  await client.query(`ALTER ROLE cobros_app PASSWORD ${client.escapeLiteral(appPassword)}`);
  await client.query('GRANT USAGE ON SCHEMA public TO cobros_app');
  await client.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cobros_app');
  await client.query('GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO cobros_app');
  await client.query('GRANT EXECUTE ON FUNCTION buscar_usuario_login(text, text) TO cobros_app');
  console.log('Migraciones al día.');
} finally {
  await client.end();
}
