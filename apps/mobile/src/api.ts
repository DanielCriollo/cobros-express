// Cliente HTTP de la API y tipos compartidos de la app.
export const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';

export interface Tarea {
  id: string;
  tipo: string;
  estado: string;
  prioridad: number;
  valor_esperado: number | null;
  cliente: string;
  documento: string | null;
  telefono: string | null;
  direccion: string;
  barrio: string | null;
  lat: number | null;
  lon: number | null;
  cuenta_id: string | null;
  cuenta: string | null;
  producto: string | null;
  valor_cuota: number | null;
  saldo: number;
  recaudado: number;
  nota: string | null;
}

export interface Yo {
  id: string;
  nombre: string;
  rol: string;
  prefijo_recibo: string;
  ultimo_recibo: number;
  empresa: {
    nombre: string;
    nit: string | null;
    config: {
      resultados_visita?: string[];
      evidencia_obligatoria?: boolean;
      recibo?: { encabezado?: string; pie?: string };
    };
  };
}

export interface VisitaDto {
  id: string;
  tarea_id: string;
  registrada_en: string;
  lat: number | null;
  lon: number | null;
  resultado: string;
  nota: string | null;
  promesa_fecha: string | null;
  promesa_valor: number | null;
  pago: null | { id: string; valor: number; numero_recibo: string; recibido_en: string };
}

export class ErrorApi extends Error {
  constructor(readonly status: number, mensaje: string) {
    super(mensaje);
  }
}

export async function llamar<T>(ruta: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.body && typeof init.body === 'string') headers['content-type'] = 'application/json';
  const r = await fetch(`${API}${ruta}`, { ...init, headers });
  if (!r.ok) {
    let mensaje = `Error ${r.status}`;
    try {
      const j = await r.json();
      mensaje = Array.isArray(j.message) ? j.message.join(', ') : j.message ?? mensaje;
    } catch { /* respuesta sin JSON */ }
    throw new ErrorApi(r.status, mensaje);
  }
  return r.json() as Promise<T>;
}

export const RESULTADOS: Record<string, string> = {
  pago_completo: 'Pagó la cuota',
  abono: 'Abonó',
  no_estaba: 'No estaba',
  promete_pagar: 'Promete pagar',
  no_tiene_dinero: 'No tiene dinero',
  cambio_direccion: 'Cambió de dirección',
};
export const RESULTADOS_CON_PAGO = ['pago_completo', 'abono'];

export const ESTADOS: Record<string, string> = {
  pendiente: 'Pendiente',
  en_camino: 'En camino',
  cobrado: 'Cobrado',
  abono: 'Abono',
  no_pago: 'No pagó',
  promesa: 'Promesa',
  cancelada: 'Cancelada',
};
