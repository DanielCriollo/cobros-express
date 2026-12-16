// Datos de prueba: una empresa demo que vende electrodomésticos puerta a puerta en Bogotá.
// Uso: pnpm db:seed  (si ya existe la empresa "demo", la reemplaza)
import pg from 'pg';
import { fakerES as faker } from '@faker-js/faker';
import { hashClave } from './clave.js';

faker.seed(2026);
const adminUrl = process.env.DATABASE_ADMIN_URL ?? 'postgres://cobros:cobros@localhost:5433/cobros';
const db = new pg.Client({ connectionString: adminUrl });

const ZONAS = [
  { nombre: 'Kennedy', lat: 4.628, lon: -74.153 },
  { nombre: 'Suba', lat: 4.741, lon: -74.083 },
];
const PRODUCTOS: Array<[string, number]> = [
  ['Nevera Haceb 250 L', 1_890_000], ['Televisor Samsung 50"', 2_150_000], ['Lavadora LG 18 kg', 1_990_000],
  ['Estufa Challenger 4 puestos', 890_000], ['Horno microondas Oster', 420_000], ['Colchón doble Spring', 1_150_000],
  ['Equipo de sonido Sony', 980_000], ['Licuadora Oster', 260_000], ['Comedor 4 puestos', 1_350_000],
];
const RESULTADOS_VISITA = ['pago_completo', 'abono', 'no_estaba', 'promete_pagar', 'no_tiene_dinero', 'cambio_direccion'];
const CLIENTES = 450; // ~15 visitas diarias por cobrador
const DIAS: Record<string, number> = { semanal: 7, quincenal: 15 };
// Orden de borrado respetando llaves foráneas (solo filas de la empresa demo)
const TABLAS_DEMO = ['auditoria', 'posicion', 'asignacion_historial', 'ausencia', 'pago_aplicacion', 'pago',
  'cierre_caja', 'visita', 'tarea_cobro', 'ruta', 'cuota', 'cuenta_por_cobrar', 'cliente', 'usuario_zona',
  'usuario', 'zona'];

function hoyBogota(): Date {
  const s = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  return new Date(`${s}T00:00:00Z`);
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const sumarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const redondear = (v: number) => Math.round(v / 1000) * 1000;

await db.connect();
await db.query('BEGIN');
try {
  const prev = await db.query<{ id: string }>(`SELECT id FROM empresa WHERE slug = 'demo'`);
  if (prev.rows[0]) {
    const id = prev.rows[0].id;
    for (const t of TABLAS_DEMO) await db.query(`DELETE FROM ${t} WHERE empresa_id = $1`, [id]);
    await db.query('DELETE FROM empresa WHERE id = $1', [id]);
  }

  const config = {
    etiquetas: { cliente: 'Cliente', cuota: 'Cuota', cuenta: 'Venta' },
    resultados_visita: RESULTADOS_VISITA,
    regla_asignacion: 'cobrador_fijo', // cobrador_fijo | por_zona | manual
    jornada: { inicio: '07:00', fin: '18:00', dias: [1, 2, 3, 4, 5, 6] },
    recibo: { encabezado: 'Electrodomésticos Demo S.A.S.', pie: 'Recibo provisional de caja' },
    evidencia_obligatoria: false,
    recargo_mora: { activo: false },
  };
  const { rows: [empresa] } = await db.query<{ id: string }>(
    `INSERT INTO empresa (nombre, nit, slug, config) VALUES ($1, $2, 'demo', $3) RETURNING id`,
    ['Electrodomésticos Demo', '900123456-7', config]);
  const E = empresa.id;

  const zonas: string[] = [];
  for (const z of ZONAS) {
    const { rows: [r] } = await db.query<{ id: string }>(
      `INSERT INTO zona (empresa_id, nombre) VALUES ($1, $2) RETURNING id`, [E, z.nombre]);
    zonas.push(r.id);
  }

  const clave = hashClave('demo1234');
  await db.query(
    `INSERT INTO usuario (empresa_id, nombre, email, rol, clave_hash) VALUES ($1, 'Admin Demo', 'admin@demo.co', 'admin', $2)`,
    [E, clave]);

  const cobradores: Array<{ id: string; zona: number }> = [];
  for (let i = 1; i <= 10; i++) {
    const zona = i <= 5 ? 0 : 1;
    const { rows: [u] } = await db.query<{ id: string }>(
      `INSERT INTO usuario (empresa_id, nombre, email, telefono, rol, clave_hash, prefijo_recibo)
       VALUES ($1, $2, $3, $4, 'cobrador', $5, $6) RETURNING id`,
      [E, faker.person.fullName(), `cobrador${i}@demo.co`, `3${faker.string.numeric(9)}`, clave,
       `C${String(i).padStart(2, '0')}`]);
    await db.query('INSERT INTO usuario_zona (empresa_id, usuario_id, zona_id) VALUES ($1, $2, $3)', [E, u.id, zonas[zona]]);
    cobradores.push({ id: u.id, zona });
  }

  const hoy = hoyBogota();
  let numCuenta = 1000;
  let totalCuotas = 0;
  for (let c = 0; c < CLIENTES; c++) {
    const cob = cobradores[c % cobradores.length];
    const z = ZONAS[cob.zona];
    const lat = z.lat + faker.number.float({ min: -0.02, max: 0.02 });
    const lon = z.lon + faker.number.float({ min: -0.02, max: 0.02 });
    const direccion = `${faker.helpers.arrayElement(['Cra', 'Cl', 'Diag', 'Tv'])} ${faker.number.int({ min: 1, max: 160 })} # ` +
      `${faker.number.int({ min: 1, max: 99 })}-${faker.number.int({ min: 1, max: 99 })}`;
    const { rows: [cli] } = await db.query<{ id: string }>(
      `INSERT INTO cliente (empresa_id, numero_documento, nombres, apellidos, telefono, direccion, barrio, ciudad,
         ubicacion, referencia_ubicacion, zona_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Bogotá', ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography, $10, $11)
       RETURNING id`,
      [E, faker.string.numeric(10), faker.person.firstName(), `${faker.person.lastName()} ${faker.person.lastName()}`,
       `3${faker.string.numeric(9)}`, direccion,
       `${z.nombre} ${faker.helpers.arrayElement(['Central', 'Norte', 'Sur', 'Occidental'])}`,
       lon, lat, faker.helpers.arrayElement(['Casa esquinera', 'Frente al parque', 'Tienda al lado', 'Portón verde', null]),
       zonas[cob.zona]]);

    const [producto, precio] = faker.helpers.arrayElement(PRODUCTOS);
    const frecuencia = faker.helpers.arrayElement(['semanal', 'quincenal']);
    const n = frecuencia === 'semanal' ? faker.helpers.arrayElement([12, 16, 24]) : faker.helpers.arrayElement([6, 8, 12]);
    const inicial = redondear(precio * 0.1);
    const valorCuota = redondear((precio - inicial) / n);
    // Ventas que empezaron hace 0 a 20 semanas; una de cada tres tiene cuota que vence justo hoy
    const desfase = c % 3 === 0 ? 0 : faker.number.int({ min: 1, max: 6 });
    const inicio = sumarDias(hoy, -faker.number.int({ min: 0, max: 20 }) * 7 + desfase);
    const { rows: [cta] } = await db.query<{ id: string }>(
      `INSERT INTO cuenta_por_cobrar (empresa_id, numero, cliente_id, descripcion, valor_total, cuota_inicial, valor_cuota,
         frecuencia, numero_cuotas, fecha_primera_cuota, cobrador_id, zona_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [E, `V-${numCuenta++}`, cli.id, producto, precio, inicial, valorCuota, frecuencia, n, iso(inicio), cob.id, zonas[cob.zona]]);

    // 70% de los clientes son cumplidos: pagaron todas las cuotas vencidas antes de hoy
    const cumplido = faker.datatype.boolean({ probability: 0.7 });
    let enMora = false;
    for (let k = 1; k <= n; k++) {
      const vence = sumarDias(inicio, (k - 1) * DIAS[frecuencia]);
      const pasada = vence < hoy;
      const pagada = pasada && (cumplido || faker.datatype.boolean({ probability: 0.5 }));
      const estado = pagada ? 'pagada' : pasada ? 'vencida' : 'pendiente';
      if (estado === 'vencida') enMora = true;
      await db.query(
        `INSERT INTO cuota (empresa_id, cuenta_id, numero, fecha_vencimiento, valor, valor_pagado, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [E, cta.id, k, iso(vence), valorCuota, pagada ? valorCuota : 0, estado]);
      totalCuotas++;
    }
    if (enMora) await db.query(`UPDATE cuenta_por_cobrar SET estado = 'en_mora' WHERE id = $1`, [cta.id]);
  }

  // Tareas de hoy: una por cuenta con cuotas que vencen hoy o están vencidas, al cobrador de cartera
  const tareas = await db.query(
    `INSERT INTO tarea_cobro (empresa_id, fecha, tipo, cliente_id, cuenta_id, cobrador_id, prioridad, valor_esperado)
     SELECT $1, $2::date, 'cuota', c.cliente_id, c.id, c.cobrador_id,
            CASE WHEN min(q.fecha_vencimiento) < $2::date THEN 1 ELSE 0 END,
            sum(q.valor - q.valor_pagado)
     FROM cuenta_por_cobrar c JOIN cuota q ON q.cuenta_id = c.id
     WHERE c.empresa_id = $1 AND q.estado <> 'pagada' AND q.fecha_vencimiento <= $2::date
     GROUP BY c.id`, [E, iso(hoy)]);

  await db.query('COMMIT');
  console.log(`Empresa demo: 1 admin, 10 cobradores, ${CLIENTES} clientes, ${totalCuotas} cuotas, ${tareas.rowCount} tareas para hoy.`);
  console.log('Acceso: empresa "demo", admin@demo.co / demo1234 (cobradores: cobrador1@demo.co a cobrador10@demo.co)');
} catch (e) {
  await db.query('ROLLBACK');
  throw e;
} finally {
  await db.end();
}
