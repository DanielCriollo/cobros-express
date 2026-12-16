// Formato de pesos y valor en letras para el recibo.
export const pesos = (v: number | null | undefined) => (v == null ? '—' : `$${v.toLocaleString('es-CO')}`);

const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce',
  'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós',
  'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos',
  'ochocientos', 'novecientos'];

function hasta999(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  let txt = CENTENAS[c];
  if (r > 0) {
    const dec = r < 30 ? UNIDADES[r] : `${DECENAS[Math.floor(r / 10)]}${r % 10 ? ` y ${UNIDADES[r % 10]}` : ''}`;
    txt = `${txt} ${dec}`;
  }
  return txt.trim();
}

/** 1.250.000 -> "un millón doscientos cincuenta mil pesos" */
export function enLetras(valor: number): string {
  const n = Math.floor(Math.abs(valor));
  if (n === 0) return 'cero pesos';
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  const partes: string[] = [];
  if (millones) partes.push(millones === 1 ? 'un millón' : `${hasta999(millones).replace(/uno$/, 'un')} millones`);
  if (miles) partes.push(miles === 1 ? 'mil' : `${hasta999(miles).replace(/uno$/, 'un')} mil`);
  if (resto) partes.push(hasta999(resto));
  const txt = partes.join(' ');
  return `${txt}${!miles && !resto && millones ? ' de' : ''} pesos`;
}
