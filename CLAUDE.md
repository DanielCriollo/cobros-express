# Cobros Express

- Idioma: código, comentarios, commits y textos de la interfaz en español.
- Monorepo pnpm (`node-linker=hoisted`). API NestJS 12 en ESM: imports relativos con extensión `.js`. TypeScript 6 (Nest CLI aún no soporta TS 7).
- Base de datos: migraciones SQL en `packages/db/migrations` (fuente de verdad), numeradas `NNN_nombre.sql`; nunca editar una ya aplicada.
- Multiempresa: toda tabla de negocio lleva `empresa_id` + política RLS. En la API, toda consulta de negocio va dentro de `DbService.conEmpresa(...)`.
- Dinero en pesos como `bigint`. Los pagos no se editan ni se borran: se anulan. IDs de visita y pago se generan en el teléfono (UUID) para que reenviar no duplique.
- Plan y decisiones: https://claude.ai/artifact/UtCf15qHt6XpkA5QcCw9ci
