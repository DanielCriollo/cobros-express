import type { PoolClient } from 'pg';

export interface Aplicacion {
  cuotaId: string;
  numero: number;
  valor: number;
}

/**
 * Reparte un pago entre las cuotas pendientes de una cuenta: primero la cuota más antigua
 * (vencida o no). Lo que sobra pasa a la siguiente como adelanto.
 * Debe correr dentro de una transacción (bloquea las cuotas con FOR UPDATE).
 */
export async function aplicarPago(
  db: PoolClient,
  empresaId: string,
  pagoId: string,
  cuentaId: string,
  valor: number,
  hoy: string,
): Promise<{ aplicaciones: Aplicacion[]; saldo: number }> {
  const { rows: cuotas } = await db.query<{ id: string; numero: number; valor: string; valor_pagado: string; fecha_vencimiento: string }>(
    `SELECT id, numero, valor, valor_pagado, fecha_vencimiento::text
     FROM cuota WHERE cuenta_id = $1 AND estado <> 'pagada'
     ORDER BY numero FOR UPDATE`,
    [cuentaId],
  );
  const saldoAntes = cuotas.reduce((s, c) => s + Number(c.valor) - Number(c.valor_pagado), 0);
  if (valor > saldoAntes) {
    throw new PagoInvalido(`El pago (${valor}) es mayor que el saldo de la cuenta (${saldoAntes})`);
  }

  let resto = valor;
  const aplicaciones: Aplicacion[] = [];
  for (const c of cuotas) {
    if (resto <= 0) break;
    const pendiente = Number(c.valor) - Number(c.valor_pagado);
    const abono = Math.min(resto, pendiente);
    resto -= abono;
    const pagada = abono === pendiente;
    const estado = pagada ? 'pagada' : 'parcial';
    await db.query('UPDATE cuota SET valor_pagado = valor_pagado + $1, estado = $2 WHERE id = $3', [abono, estado, c.id]);
    await db.query(
      'INSERT INTO pago_aplicacion (empresa_id, pago_id, cuota_id, valor) VALUES ($1, $2, $3, $4)',
      [empresaId, pagoId, c.id, abono],
    );
    aplicaciones.push({ cuotaId: c.id, numero: c.numero, valor: abono });
  }

  const saldo = saldoAntes - valor;
  // Estado de la cuenta: pagada, en mora (queda alguna cuota vencida sin pagar) o activa
  const { rows: [m] } = await db.query<{ vencidas: string }>(
    `SELECT count(*) AS vencidas FROM cuota
     WHERE cuenta_id = $1 AND estado <> 'pagada' AND fecha_vencimiento < $2::date`,
    [cuentaId, hoy],
  );
  const estado = saldo === 0 ? 'pagada' : Number(m.vencidas) > 0 ? 'en_mora' : 'activa';
  await db.query('UPDATE cuenta_por_cobrar SET estado = $1 WHERE id = $2', [estado, cuentaId]);
  return { aplicaciones, saldo };
}

export class PagoInvalido extends Error {}
