import { BadRequestException } from '@nestjs/common';

export const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const HOY_SQL = `(now() AT TIME ZONE 'America/Bogota')::date`;

/** Lee ?pagina= y ?por_pagina= (máximo 100) y devuelve el LIMIT/OFFSET listos para SQL. */
export function paginacion(pagina?: string, porPagina?: string) {
  const p = Math.max(1, Number.parseInt(pagina ?? '1', 10) || 1);
  const pp = Math.min(100, Math.max(5, Number.parseInt(porPagina ?? '25', 10) || 25));
  return { pagina: p, por_pagina: pp, limite: pp, desplazamiento: (p - 1) * pp };
}

export function validarFecha(valor: string | undefined, nombre = 'fecha') {
  if (valor && !FECHA.test(valor)) throw new BadRequestException(`${nombre} debe ser AAAA-MM-DD`);
  return valor || null;
}

/** Texto de búsqueda para ILIKE, o null si viene vacío. */
export function patron(buscar?: string) {
  const b = buscar?.trim();
  return b ? `%${b.replace(/[%_\\]/g, (m) => `\\${m}`)}%` : null;
}
