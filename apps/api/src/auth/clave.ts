// Mismo formato que packages/db/src/clave.ts: scrypt$<sal>$<hash>
import { scryptSync, timingSafeEqual } from 'node:crypto';

export function verificarClave(clave: string, guardado: string): boolean {
  const [alg, sal, hash] = guardado.split('$');
  if (alg !== 'scrypt' || !sal || !hash) return false;
  const calc = scryptSync(clave, sal, 64);
  const esperado = Buffer.from(hash, 'hex');
  return esperado.length === calc.length && timingSafeEqual(esperado, calc);
}
