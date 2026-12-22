// Datos de prueba realistas para la empresa "demo" (electrodomésticos a crédito, puerta a puerta, Pasto - Nariño).
// Simula la operación día a día: ventas, cuotas, tareas, visitas, pagos con recibo, anulaciones, cierres de caja,
// ausencias con reasignación, recorridos GPS de hoy y la agenda de los próximos días.
//
// Uso: pnpm db:seed   (si ya existe la empresa "demo", la reemplaza)
// Volumen por variables de entorno:
//   SEED_CLIENTES=900  SEED_COBRADORES=12  SEED_DIAS_HISTORIA=60  SEED_DIAS_FUTURO=14
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { fakerES as faker } from '@faker-js/faker';
import { hashClave } from './clave.js';

faker.seed(2026);
const adminUrl = process.env.DATABASE_ADMIN_URL ?? 'postgres://cobros:cobros@localhost:5433/cobros';
const db = new pg.Client({ connectionString: adminUrl });

const CLIENTES = Number(process.env.SEED_CLIENTES ?? 900);
const COBRADORES = Number(process.env.SEED_COBRADORES ?? 12);
const DIAS_HISTORIA = Number(process.env.SEED_DIAS_HISTORIA ?? 60);
const DIAS_FUTURO = Number(process.env.SEED_DIAS_FUTURO ?? 14);
const HORA_INICIO = 7.5; // la jornada arranca 7:30 a. m.

// Pasto (Nariño): cuatro zonas de cobro con barrios reales y su centro aproximado
const ZONAS = [
  { nombre: 'Centro', lat: 1.2140, lon: -77.2790, barrios: ['San Andrés', 'Las Cuadras', 'Santiago', 'Bomboná', 'San Felipe', 'Obrero'] },
  { nombre: 'Norte', lat: 1.2290, lon: -77.2850, barrios: ['Torobajo', 'Pandiaco', 'La Aurora', 'Juanoy', 'Morasurco', 'Panamericano'] },
  { nombre: 'Sur', lat: 1.1985, lon: -77.2770, barrios: ['Chapal', 'El Ejido', 'Santa Bárbara', 'Caicedonia', 'Lorenzo de Aldana', 'Mijitayo'] },
  { nombre: 'Oriente', lat: 1.2125, lon: -77.2635, barrios: ['Santa Mónica', 'El Tejar', 'Corazón de Jesús', 'La Carolina', 'Villa Lucía', 'Pucalpa'] },
];
const PRODUCTOS: Array<[string, number]> = [
  ['Nevera Haceb 250 L', 1_890_000], ['Nevera Mabe 400 L', 2_690_000], ['Televisor Samsung 50"', 2_150_000],
  ['Televisor LG 43"', 1_490_000], ['Lavadora LG 18 kg', 1_990_000], ['Lavadora Whirlpool 13 kg', 1_550_000],
  ['Estufa Challenger 4 puestos', 890_000], ['Horno microondas Oster', 420_000], ['Colchón doble Spring', 1_150_000],
  ['Equipo de sonido Sony', 980_000], ['Licuadora Oster', 260_000], ['Comedor 4 puestos', 1_350_000],
  ['Sala en L', 2_400_000], ['Celular Samsung A35', 1_299_000], ['Portátil Lenovo IdeaPad', 2_299_000],
  ['Bicicleta GW', 850_000], ['Ventilador Samurai', 180_000], ['Olla arrocera Imusa', 150_000],
];
// Nombres y apellidos comunes en Colombia
const NOMBRES_H = ['Juan Carlos', 'Luis Fernando', 'Andrés', 'Jhon Jairo', 'Carlos Andrés', 'José', 'Diego', 'Oscar', 'Fabián',
  'Wilson', 'Edwin', 'Javier', 'Héctor', 'Camilo', 'Julián', 'Mauricio', 'Alexander', 'Jairo', 'Hernán', 'Nelson', 'Brayan', 'Sebastián'];
const NOMBRES_M = ['María Fernanda', 'Luz Marina', 'Diana', 'Sandra Milena', 'Paola Andrea', 'Claudia', 'Martha Lucía', 'Gloria',
  'Yolanda', 'Adriana', 'Leidy Johana', 'Natalia', 'Carolina', 'Ana María', 'Blanca Nubia', 'Erika', 'Lorena', 'Marleny', 'Rosa Elena', 'Yeimy'];
const APELLIDOS = ['Rodríguez', 'Gómez', 'González', 'Martínez', 'García', 'López', 'Hernández', 'Sánchez', 'Ramírez', 'Pérez',
  'Díaz', 'Moreno', 'Muñoz', 'Rojas', 'Jiménez', 'Vargas', 'Castro', 'Gutiérrez', 'Ortiz', 'Herrera', 'Suárez', 'Torres', 'Ruiz',
  'Romero', 'Ríos', 'Cárdenas', 'Mejía', 'Parra', 'Castillo', 'Salazar', 'Quintero', 'Restrepo', 'Ospina', 'Cifuentes', 'Pineda',
  'Beltrán', 'Acosta', 'Bermúdez', 'Galindo', 'Patiño', 'Bonilla', 'Guerrero', 'Cortés', 'Rincón', 'Murillo', 'Zapata'];
const nombre = (sexo?: 'h' | 'm') => faker.helpers.arrayElement((sexo ?? faker.helpers.arrayElement(['h', 'm'])) === 'h' ? NOMBRES_H : NOMBRES_M);
const apellidos = () => `${faker.helpers.arrayElement(APELLIDOS)} ${faker.helpers.arrayElement(APELLIDOS)}`;
const RESULTADOS_VISITA = ['pago_completo', 'abono', 'no_estaba', 'promete_pagar', 'no_tiene_dinero', 'cambio_direccion'];
const NOTAS_NO_PAGO = ['Dice que le pagan el viernes', 'Casa cerrada', 'Atendió la hija, el titular no estaba',
  'Está sin trabajo este mes', 'Pide pasar la otra semana', 'Se mudó, dejaron teléfono nuevo', null, null];
const DIAS: Record<string, number> = { semanal: 7, quincenal: 15, mensual: 30 };
// Orden de borrado respetando llaves foráneas (solo filas de la empresa demo)
const TABLAS_DEMO = ['auditoria', 'posicion', 'asignacion_historial', 'ausencia', 'pago_aplicacion', 'pago',
  'cierre_caja', 'visita', 'tarea_cobro', 'ruta', 'cuota', 'cuenta_por_cobrar', 'cliente', 'usuario_zona',
  'usuario', 'zona'];

// ---------- utilidades de fecha (hora de Bogotá, UTC-5 sin horario de verano) ----------
function hoyBogota(): Date {
  const s = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  return new Date(`${s}T00:00:00Z`);
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const sumarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const redondear = (v: number) => Math.max(1000, Math.round(v / 1000) * 1000);
/** Instante UTC de una hora local de Bogotá en el día d (hora decimal, ej. 14.5 = 2:30 p. m.). */
const aLas = (d: Date, hora: number) => new Date(d.getTime() + (hora + 5) * 3_600_000);
const esDomingo = (d: Date) => d.getUTCDay() === 0;
const punto = (lat: number, lon: number) => `SRID=4326;POINT(${lon.toFixed(6)} ${lat.toFixed(6)})`;

/** Inserta muchas filas en lotes con un solo INSERT por lote. */
async function insertar(tabla: string, columnas: string[], filas: unknown[][]) {
  const lote = Math.floor(30_000 / columnas.length);
  for (let i = 0; i < filas.length; i += lote) {
    const parte = filas.slice(i, i + lote);
    const valores: unknown[] = [];
    const tuplas = parte.map((f, j) => {
      valores.push(...f);
      return `(${f.map((_, k) => `$${j * columnas.length + k + 1}`).join(',')})`;
    });
    await db.query(`INSERT INTO ${tabla} (${columnas.join(',')}) VALUES ${tuplas.join(',')}`, valores);
  }
}

// ---------- modelo en memoria ----------
type Perfil = 'puntual' | 'irregular' | 'moroso';
interface Cuota { id: string; numero: number; vence: Date; valor: number; pagado: number }
interface Cuenta {
  id: string; clienteId: string; cobrador: number; zona: number; perfil: Perfil; lat: number; lon: number;
  valorCuota: number; cuotas: Cuota[]; ultimaVisita: Date | null; promesa: Date | null;
}
const saldo = (c: Cuenta) => c.cuotas.reduce((s, q) => s + q.valor - q.pagado, 0);
const vencido = (c: Cuenta, d: Date) => c.cuotas.filter((q) => q.vence <= d).reduce((s, q) => s + q.valor - q.pagado, 0);

await db.connect();
await db.query('BEGIN');
const t0 = Date.now();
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
    jornada: { inicio: '07:30', fin: '18:00', dias: [1, 2, 3, 4, 5, 6] },
    recibo: { encabezado: 'Hogar Fácil Electrodomésticos S.A.S.', pie: 'Recibo provisional de caja. Conserve este comprobante.' },
    evidencia_obligatoria: false,
    recargo_mora: { activo: false },
  };
  const { rows: [empresa] } = await db.query<{ id: string }>(
    `INSERT INTO empresa (nombre, nit, slug, config) VALUES ($1, $2, 'demo', $3) RETURNING id`,
    ['Hogar Fácil Electrodomésticos', '901456789-3', config]);
  const E = empresa.id;

  const zonas: string[] = [];
  for (const z of ZONAS) {
    const { rows: [r] } = await db.query<{ id: string }>(
      `INSERT INTO zona (empresa_id, nombre) VALUES ($1, $2) RETURNING id`, [E, z.nombre]);
    zonas.push(r.id);
  }

  // ---------- usuarios ----------
  const clave = hashClave('demo1234');
  const { rows: [admin] } = await db.query<{ id: string }>(
    `INSERT INTO usuario (empresa_id, nombre, email, telefono, rol, clave_hash)
     VALUES ($1, 'Laura Méndez', 'admin@demo.co', '3104567890', 'admin', $2) RETURNING id`, [E, clave]);
  await db.query(
    `INSERT INTO usuario (empresa_id, nombre, email, telefono, rol, clave_hash)
     VALUES ($1, 'Jorge Ramírez', 'supervisor@demo.co', '3157894561', 'supervisor', $2)`, [E, clave]);

  const cobradores: Array<{ id: string; zona: number; prefijo: string; recibo: number }> = [];
  for (let i = 1; i <= COBRADORES; i++) {
    const zona = (i - 1) % ZONAS.length;
    const prefijo = `C${String(i).padStart(2, '0')}`;
    const { rows: [u] } = await db.query<{ id: string }>(
      `INSERT INTO usuario (empresa_id, nombre, email, telefono, rol, clave_hash, prefijo_recibo)
       VALUES ($1, $2, $3, $4, 'cobrador', $5, $6) RETURNING id`,
      [E, `${nombre('h').split(' ')[0]} ${apellidos()}`, `cobrador${i}@demo.co`,
       `3${faker.string.numeric(9)}`, clave, prefijo]);
    await db.query('INSERT INTO usuario_zona (empresa_id, usuario_id, zona_id) VALUES ($1, $2, $3)', [E, u.id, zonas[zona]]);
    cobradores.push({ id: u.id, zona, prefijo, recibo: 0 });
  }
  // Compañero de zona que cubre a cada cobrador cuando falta
  const suplente = (i: number) => {
    const misma = cobradores.map((c, k) => k).filter((k) => k !== i && cobradores[k].zona === cobradores[i].zona);
    return misma[0] ?? (i + 1) % cobradores.length;
  };

  const hoy = hoyBogota();
  const desde = sumarDias(hoy, -DIAS_HISTORIA);

  // Ausencias: el último cobrador está de permiso hoy y mañana; otro tuvo incapacidad hace dos semanas
  const ausencias = [
    { cob: COBRADORES - 1, desde: hoy, hasta: sumarDias(hoy, 1), motivo: 'Cita médica y diligencia familiar' },
    { cob: Math.min(2, COBRADORES - 1), desde: sumarDias(hoy, -16), hasta: sumarDias(hoy, -14), motivo: 'Incapacidad' },
  ];
  await insertar('ausencia', ['empresa_id', 'cobrador_id', 'desde', 'hasta', 'motivo'],
    ausencias.map((a) => [E, cobradores[a.cob].id, iso(a.desde), iso(a.hasta), a.motivo]));
  const ausente = (cob: number, d: Date) => ausencias.some((a) => a.cob === cob && d >= a.desde && d <= a.hasta);

  // ---------- clientes, ventas y cuotas ----------
  const filasCliente: unknown[][] = [];
  const filasCuenta: unknown[][] = [];
  const cuentas: Cuenta[] = [];
  let numCuenta = 10_000;
  const documentos = new Set<string>();
  for (let c = 0; c < CLIENTES; c++) {
    const cob = c % COBRADORES;
    const zi = cobradores[cob].zona;
    const z = ZONAS[zi];
    const lat = z.lat + faker.number.float({ min: -0.007, max: 0.007 });
    const lon = z.lon + faker.number.float({ min: -0.007, max: 0.007 });
    let doc = faker.string.numeric({ length: 10, allowLeadingZeros: false });
    while (documentos.has(doc)) doc = faker.string.numeric({ length: 10, allowLeadingZeros: false });
    documentos.add(doc);
    const clienteId = randomUUID();
    // Direcciones al estilo de Pasto: calles y carreras bajas, y manzanas en los barrios nuevos
    const direccion = faker.datatype.boolean({ probability: 0.2 })
      ? `Mz ${faker.number.int({ min: 1, max: 30 })} Casa ${faker.number.int({ min: 1, max: 40 })}`
      : `${faker.helpers.arrayElement(['Cra', 'Cl', 'Cra', 'Cl', 'Diag', 'Av'])} ${faker.number.int({ min: 1, max: 45 })}` +
        `${faker.helpers.arrayElement(['', '', '', 'A', 'B'])} # ${faker.number.int({ min: 1, max: 40 })}-${faker.number.int({ min: 1, max: 99 })}`;
    filasCliente.push([clienteId, E, doc, nombre(), apellidos(),
      `3${faker.string.numeric(9)}`, direccion, faker.helpers.arrayElement(z.barrios), 'Pasto', punto(lat, lon),
      faker.helpers.arrayElement(['Casa esquinera', 'Frente al parque', 'Tienda al lado', 'Portón verde', 'Segundo piso, timbre 2', 'Al lado de la droguería', null]),
      `${nombre()} ${faker.helpers.arrayElement(APELLIDOS)}`, `3${faker.string.numeric(9)}`, zonas[zi]]);

    const perfil: Perfil = faker.helpers.weightedArrayElement([
      { value: 'puntual', weight: 60 }, { value: 'irregular', weight: 28 }, { value: 'moroso', weight: 12 }]);
    // 15% de los clientes tiene una segunda compra
    const compras = faker.datatype.boolean({ probability: 0.15 }) ? 2 : 1;
    for (let v = 0; v < compras; v++) {
      const [producto, precio] = faker.helpers.arrayElement(PRODUCTOS);
      const frecuencia = faker.helpers.weightedArrayElement([
        { value: 'semanal', weight: 55 }, { value: 'quincenal', weight: 35 }, { value: 'mensual', weight: 10 }]);
      const n = frecuencia === 'semanal' ? faker.helpers.arrayElement([12, 16, 20, 24])
        : frecuencia === 'quincenal' ? faker.helpers.arrayElement([6, 8, 10, 12]) : faker.helpers.arrayElement([4, 6, 10]);
      const inicial = redondear(precio * faker.helpers.arrayElement([0, 0.1, 0.1, 0.2]));
      const valorCuota = redondear((precio - inicial) / n);
      // Ventas hechas desde hace ~8 meses hasta la semana pasada
      const venta = sumarDias(hoy, -faker.number.int({ min: 7, max: 240 }));
      const primera = sumarDias(venta, DIAS[frecuencia]);
      const id = randomUUID();
      const cuotas: Cuota[] = [];
      for (let k = 1; k <= n; k++) {
        cuotas.push({ id: randomUUID(), numero: k, vence: sumarDias(primera, (k - 1) * DIAS[frecuencia]), valor: valorCuota, pagado: 0 });
      }
      // Las cuotas que vencieron antes de la ventana simulada se resuelven según el perfil del cliente
      for (const q of cuotas) {
        if (q.vence >= desde) break;
        const p = perfil === 'puntual' ? 1 : perfil === 'irregular' ? 0.85 : 0.55;
        if (faker.datatype.boolean({ probability: p })) q.pagado = q.valor;
      }
      filasCuenta.push([id, E, `V-${numCuenta++}`, clienteId, producto, precio, inicial, valorCuota, frecuencia, n,
        iso(primera), cobradores[cob].id, zonas[zi], iso(venta)]);
      cuentas.push({ id, clienteId, cobrador: cob, zona: zi, perfil, lat, lon, valorCuota, cuotas, ultimaVisita: null, promesa: null });
    }
  }
  await insertar('cliente', ['id', 'empresa_id', 'numero_documento', 'nombres', 'apellidos', 'telefono', 'direccion', 'barrio',
    'ciudad', 'ubicacion', 'referencia_ubicacion', 'referencia_nombre', 'referencia_telefono', 'zona_id'], filasCliente);
  await insertar('cuenta_por_cobrar', ['id', 'empresa_id', 'numero', 'cliente_id', 'descripcion', 'valor_total', 'cuota_inicial',
    'valor_cuota', 'frecuencia', 'numero_cuotas', 'fecha_primera_cuota', 'cobrador_id', 'zona_id', 'creado_en'], filasCuenta);

  // ---------- simulación día por día ----------
  const filasTarea: unknown[][] = [];
  const filasVisita: unknown[][] = [];
  const filasPago: unknown[][] = [];
  const filasAplic: unknown[][] = [];
  const filasHist: unknown[][] = [];
  const filasCierre: unknown[][] = [];
  const filasPos: unknown[][] = [];
  const cierrePorPago = new Map<string, string>();
  const nowMs = Date.now();
  // Qué tanto del día de hoy ya pasó (para dejar parte de la ruta hecha y parte pendiente)
  const horaAhora = (nowMs - aLas(hoy, 0).getTime()) / 3_600_000;
  const avanceHoy = Math.max(0, Math.min(0.55, (horaAhora - HORA_INICIO) / 10.5));

  function aplicar(c: Cuenta, pagoId: string, valor: number) {
    let resto = valor;
    for (const q of c.cuotas) {
      if (resto <= 0) break;
      const pend = q.valor - q.pagado;
      if (pend <= 0) continue;
      const abono = Math.min(resto, pend);
      q.pagado += abono;
      resto -= abono;
      filasAplic.push([E, pagoId, q.id, abono]);
    }
  }

  let dia = desde;
  let anterior = sumarDias(desde, -1);
  for (let offset = -DIAS_HISTORIA; offset <= DIAS_FUTURO; offset++, dia = sumarDias(dia, 1)) {
    if (esDomingo(dia)) continue;
    const pasado = offset < 0;
    const esHoy = offset === 0;
    const tareasDia: Array<{ id: string; c: Cuenta; cob: number; tipo: string; esperado: number; prioridad: number; nota: string | null }> = [];

    for (const c of cuentas) {
      if (saldo(c) === 0) continue;
      const nueva = c.cuotas.some((q) => q.vence > anterior && q.vence <= dia && q.pagado < q.valor);
      const enMora = c.cuotas.some((q) => q.vence <= anterior && q.pagado < q.valor);
      const promesaHoy = c.promesa && iso(c.promesa) === iso(dia);
      const revisita = enMora && (!c.ultimaVisita || (dia.getTime() - c.ultimaVisita.getTime()) / 86_400_000 >= 4);
      // En el futuro solo se agendan cuotas que vencen y promesas; la mora se replanifica cada mañana
      if (!(nueva || promesaHoy || (revisita && !(offset > 0)))) continue;
      let cob = c.cobrador;
      if (ausente(cob, dia)) cob = suplente(cob);
      const esperado = offset > 0 ? c.cuotas.filter((q) => q.vence > anterior && q.vence <= dia).reduce((s, q) => s + q.valor - q.pagado, 0) : vencido(c, dia);
      if (esperado <= 0) continue;
      tareasDia.push({
        id: randomUUID(), c, cob, tipo: promesaHoy ? 'promesa' : 'cuota', esperado, prioridad: enMora ? 1 : 0,
        nota: promesaHoy ? 'El cliente prometió pagar hoy' : null,
      });
      if (promesaHoy) c.promesa = null;
    }
    // Algunas visitas extraordinarias creadas por la oficina (actualizar datos, entrega de documentos)
    if (!pasado || faker.datatype.boolean({ probability: 0.3 })) {
      for (let k = 0; k < (esHoy ? 4 : 1); k++) {
        const c = faker.helpers.arrayElement(cuentas);
        const cob = ausente(c.cobrador, dia) ? suplente(c.cobrador) : c.cobrador;
        if (tareasDia.some((t) => t.c === c)) continue;
        tareasDia.push({ id: randomUUID(), c, cob, tipo: 'extraordinaria', esperado: 0, prioridad: 0,
          nota: faker.helpers.arrayElement(['Actualizar teléfono y dirección', 'Entregar paz y salvo', 'Verificar dirección nueva', 'Cobro de saldo a pedido de gerencia']) });
      }
    }

    // Orden de la ruta: por barrio y cercanía aproximada, mora primero
    const porCobrador = new Map<number, typeof tareasDia>();
    for (const t of tareasDia) porCobrador.set(t.cob, [...(porCobrador.get(t.cob) ?? []), t]);

    for (const [cob, lista] of porCobrador) {
      lista.sort((a, b) => b.prioridad - a.prioridad || a.c.lat - b.c.lat);
      const cobId = cobradores[cob].id;
      // Hoy: parte de la ruta ya está hecha (el cobrador 1 lleva poco, para que haya qué probar)
      const hechas = pasado ? lista.length : esHoy ? Math.floor(lista.length * (cob === 0 ? Math.min(avanceHoy, 0.25) : avanceHoy)) : 0;
      let hora = HORA_INICIO + faker.number.float({ min: 0, max: 0.6 });
      const recorrido: Array<{ t: Date; lat: number; lon: number }> = [];
      let totalDia = 0;
      const pagosDia: string[] = [];

      lista.forEach((t, orden) => {
        let estado = 'pendiente';
        // 4% de las visitas del pasado quedaron sin hacer
        const visitar = orden < hechas && !(pasado && faker.datatype.boolean({ probability: 0.04 }));
        if (visitar) {
          hora += faker.number.float({ min: 0.25, max: 0.75 });
          const cuando = aLas(dia, hora);
          const c = t.c;
          const vlat = c.lat + faker.number.float({ min: -0.0003, max: 0.0003 });
          const vlon = c.lon + faker.number.float({ min: -0.0003, max: 0.0003 });
          recorrido.push({ t: cuando, lat: vlat, lon: vlon });
          let resultado: string;
          let valor = 0;
          let promesaFecha: Date | null = null;
          if (t.tipo === 'extraordinaria') {
            resultado = 'no_tiene_dinero';
          } else {
            const pesos = c.perfil === 'puntual' ? [78, 10, 6, 4, 2, 0] : c.perfil === 'irregular' ? [40, 25, 13, 12, 9, 1] : [12, 20, 25, 20, 20, 3];
            resultado = faker.helpers.weightedArrayElement(RESULTADOS_VISITA.map((value, i) => ({ value, weight: pesos[i] || 0.1 })));
          }
          if (resultado === 'pago_completo') valor = t.esperado;
          if (resultado === 'abono') valor = Math.min(t.esperado, redondear(t.esperado * faker.number.float({ min: 0.25, max: 0.7 })));
          if (resultado === 'abono' && valor >= t.esperado) resultado = 'pago_completo';
          if (resultado === 'promete_pagar') promesaFecha = sumarDias(dia, faker.number.int({ min: 2, max: 6 }));
          if (promesaFecha && esDomingo(promesaFecha)) promesaFecha = sumarDias(promesaFecha, 1);
          const visitaId = randomUUID();
          filasVisita.push([visitaId, E, t.id, cobId, cuando, punto(vlat, vlon), resultado,
            valor > 0 ? null : t.tipo === 'extraordinaria' ? 'Datos actualizados' : faker.helpers.arrayElement(NOTAS_NO_PAGO),
            promesaFecha ? iso(promesaFecha) : null, promesaFecha ? t.esperado : null,
            new Date(Math.min(cuando.getTime() + faker.number.int({ min: 5, max: 900 }) * 1000, nowMs))]);
          c.ultimaVisita = dia;
          if (promesaFecha) c.promesa = promesaFecha;
          estado = valor > 0 ? (valor >= t.esperado ? 'cobrado' : 'abono') : promesaFecha ? 'promesa' : 'no_pago';
          if (valor > 0) {
            const pagoId = randomUUID();
            const cobr = cobradores[cob];
            cobr.recibo++;
            const numero = `${cobr.prefijo}-${String(cobr.recibo).padStart(6, '0')}`;
            // 0,5% de los pagos se anularon (error de digitación); se reemplazan por uno nuevo
            const anulado = pasado && faker.datatype.boolean({ probability: 0.005 });
            filasPago.push([pagoId, E, c.id, visitaId, cobId, valor, numero, cuando, punto(vlat, vlon),
              anulado ? 'anulado' : 'valido', anulado ? admin.id : null, anulado ? 'Valor digitado mal, se emitió recibo nuevo' : null]);
            if (!anulado) {
              aplicar(c, pagoId, valor);
              totalDia += valor;
              pagosDia.push(pagoId);
            }
          }
        }
        filasTarea.push([t.id, E, iso(dia), t.tipo, t.c.clienteId, t.c.id, cobId, orden + 1, t.prioridad,
          t.esperado || null, estado, t.nota, aLas(dia, 6)]);
        if (t.cob !== t.c.cobrador) {
          filasHist.push([E, t.id, cobradores[t.c.cobrador].id, cobId, 'Ausencia del cobrador de cartera', admin.id, aLas(dia, 6.5)]);
        }
      });

      // Cierre de caja de los días pasados (los dos últimos cobradores no han cerrado ayer)
      const ayer = offset === -1 || (offset === -2 && esDomingo(sumarDias(dia, 1)));
      if (pasado && totalDia > 0 && !(ayer && cob >= COBRADORES - 2)) {
        const cierreId = randomUUID();
        const diferencia = faker.datatype.boolean({ probability: 0.06 }) ? -faker.helpers.arrayElement([2000, 5000, 10000, 20000]) : 0;
        filasCierre.push([cierreId, E, cobId, iso(dia), totalDia, totalDia + diferencia, admin.id,
          diferencia ? 'Faltante, se descuenta de nómina' : null, aLas(dia, 18.5)]);
        for (const p of pagosDia) cierrePorPago.set(p, cierreId);
      }

      // Recorrido GPS de hoy: un punto cada ~4 minutos entre visitas, más la última señal reciente
      if (esHoy && recorrido.length > 0) {
        const z = ZONAS[cobradores[cob].zona];
        let prev = { t: aLas(dia, HORA_INICIO), lat: z.lat, lon: z.lon };
        for (const p of recorrido) {
          const pasos = Math.max(1, Math.round((p.t.getTime() - prev.t.getTime()) / 240_000));
          for (let s = 1; s <= pasos; s++) {
            const f = s / pasos;
            filasPos.push([E, cobId, new Date(prev.t.getTime() + (p.t.getTime() - prev.t.getTime()) * f),
              punto(prev.lat + (p.lat - prev.lat) * f + faker.number.float({ min: -0.0002, max: 0.0002 }),
                prev.lon + (p.lon - prev.lon) * f + faker.number.float({ min: -0.0002, max: 0.0002 })),
              faker.number.int({ min: 5, max: 25 }), Math.max(15, 98 - Math.round((p.t.getTime() - aLas(dia, HORA_INICIO).getTime()) / 1_200_000))]);
          }
          prev = p;
        }
        if (prev.t.getTime() < nowMs) {
          filasPos.push([E, cobId, new Date(nowMs - faker.number.int({ min: 30, max: 400 }) * 1000), punto(prev.lat, prev.lon), 12, 40]);
        }
      }
    }
    anterior = dia;
  }

  // ---------- guardar lo simulado ----------
  await insertar('tarea_cobro', ['id', 'empresa_id', 'fecha', 'tipo', 'cliente_id', 'cuenta_id', 'cobrador_id', 'orden', 'prioridad',
    'valor_esperado', 'estado', 'nota', 'creado_en'], filasTarea);
  await insertar('visita', ['id', 'empresa_id', 'tarea_id', 'cobrador_id', 'registrada_en', 'ubicacion', 'resultado', 'nota',
    'promesa_fecha', 'promesa_valor', 'sincronizada_en'], filasVisita);
  await insertar('cierre_caja', ['id', 'empresa_id', 'cobrador_id', 'fecha', 'total_esperado', 'total_entregado', 'recibido_por',
    'nota', 'creado_en'], filasCierre);
  await insertar('pago', ['id', 'empresa_id', 'cuenta_id', 'visita_id', 'cobrador_id', 'valor', 'numero_recibo', 'recibido_en',
    'ubicacion', 'estado', 'anulado_por', 'motivo_anulacion', 'cierre_id'],
    filasPago.map((f) => [...f, cierrePorPago.get(f[0] as string) ?? null]));
  const filasCuota: unknown[][] = [];
  for (const c of cuentas) {
    for (const q of c.cuotas) {
      const estado = q.pagado >= q.valor ? 'pagada' : q.pagado > 0 ? 'parcial' : q.vence < hoy ? 'vencida' : 'pendiente';
      filasCuota.push([q.id, E, c.id, q.numero, iso(q.vence), q.valor, q.pagado, estado]);
    }
  }
  await insertar('cuota', ['id', 'empresa_id', 'cuenta_id', 'numero', 'fecha_vencimiento', 'valor', 'valor_pagado', 'estado'], filasCuota);
  await insertar('pago_aplicacion', ['empresa_id', 'pago_id', 'cuota_id', 'valor'], filasAplic);
  await insertar('asignacion_historial', ['empresa_id', 'tarea_id', 'cobrador_anterior', 'cobrador_nuevo', 'motivo', 'hecho_por',
    'hecho_en'], filasHist);
  await insertar('posicion', ['empresa_id', 'cobrador_id', 'registrada_en', 'ubicacion', 'precision_m', 'bateria'], filasPos);

  await db.query(
    `UPDATE cuenta_por_cobrar c SET estado = CASE
       WHEN NOT EXISTS (SELECT 1 FROM cuota q WHERE q.cuenta_id = c.id AND q.estado <> 'pagada') THEN 'pagada'
       WHEN EXISTS (SELECT 1 FROM cuota q WHERE q.cuenta_id = c.id AND q.estado <> 'pagada' AND q.fecha_vencimiento < $2::date) THEN 'en_mora'
       ELSE 'activa' END
     WHERE c.empresa_id = $1`, [E, iso(hoy)]);
  for (const c of cobradores) await db.query('UPDATE usuario SET ultimo_recibo = $1 WHERE id = $2', [c.recibo, c.id]);

  await db.query('COMMIT');
  const hoyN = filasTarea.filter((f) => f[2] === iso(hoy)).length;
  console.log(`Empresa demo lista en ${((Date.now() - t0) / 1000).toFixed(1)} s:`);
  console.log(`  ${COBRADORES} cobradores, ${CLIENTES} clientes, ${filasCuenta.length} ventas, ${filasCuota.length} cuotas`);
  console.log(`  ${filasTarea.length} tareas (${hoyN} hoy), ${filasVisita.length} visitas, ${filasPago.length} pagos, ${filasCierre.length} cierres, ${filasPos.length} posiciones`);
  console.log('Acceso: empresa "demo", admin@demo.co / demo1234 (también supervisor@demo.co y cobrador1..N@demo.co)');
} catch (e) {
  await db.query('ROLLBACK');
  throw e;
} finally {
  await db.end();
}
