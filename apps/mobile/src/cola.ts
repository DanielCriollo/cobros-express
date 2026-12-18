// Cola de envío: cada visita y pago se guarda primero en el teléfono y se sube cuando hay señal.
import { Platform } from 'react-native';
import { almacen, Pendiente } from './almacen';
import { API, ErrorApi, llamar, VisitaDto } from './api';

let sincronizando = false;

export async function encolar(visita: VisitaDto, foto: string | null) {
  const cola = await almacen.cola();
  cola.push({ visita, foto, enviada: false, error: null });
  await almacen.guardarCola(cola);
}

/** Sube lo pendiente en orden. Devuelve cuántos registros quedan sin subir. */
export async function sincronizar(token: string): Promise<number> {
  if (sincronizando) return (await almacen.cola()).length;
  sincronizando = true;
  try {
    const cola = await almacen.cola();
    const quedan: Pendiente[] = [];
    let sinSenal = false;
    for (const p of cola) {
      if (sinSenal) { quedan.push(p); continue; }
      try {
        if (!p.enviada) {
          await llamar('/visitas', token, { method: 'POST', body: JSON.stringify(p.visita) });
          p.enviada = true;
          p.error = null;
        }
        if (p.foto) await subirFoto(token, p.visita.id, p.foto);
      } catch (e) {
        if (e instanceof ErrorApi && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 408) {
          // El servidor rechazó el registro: queda guardado con el motivo para revisarlo con la oficina.
          p.error = e.message;
        } else {
          sinSenal = true; // sin conexión o error del servidor: se reintenta después
        }
        quedan.push(p);
      }
    }
    await almacen.guardarCola(quedan);
    return quedan.length;
  } finally {
    sincronizando = false;
  }
}

async function subirFoto(token: string, visitaId: string, uri: string) {
  const form = new FormData();
  if (Platform.OS === 'web') {
    // En el navegador la foto es un blob: o data: URI; se convierte a archivo
    const blob = await (await fetch(uri)).blob();
    form.append('foto', new File([blob], `${visitaId}.jpg`, { type: 'image/jpeg' }));
  } else {
    form.append('foto', { uri, name: `${visitaId}.jpg`, type: 'image/jpeg' } as unknown as Blob);
  }
  const r = await fetch(`${API}/visitas/${visitaId}/evidencia`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: form,
  });
  if (!r.ok) throw new ErrorApi(r.status, `No se pudo subir la foto (${r.status})`);
}
