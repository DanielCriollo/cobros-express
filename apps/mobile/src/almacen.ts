// Datos guardados en el teléfono para trabajar sin señal.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Tarea, VisitaDto, Yo } from './api';

const K = { sesion: 'sesion', yo: 'yo', tareas: 'tareas', cola: 'cola', recibo: 'ultimo_recibo' };

export interface Sesion { token: string; nombre: string }

/** Registro pendiente de subir. `enviada` = la visita ya llegó; solo falta la foto. */
export interface Pendiente { visita: VisitaDto; foto: string | null; enviada: boolean; error: string | null }

async function leer<T>(k: string): Promise<T | null> {
  const v = await AsyncStorage.getItem(k);
  return v ? (JSON.parse(v) as T) : null;
}
const guardar = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v));

export const almacen = {
  sesion: () => leer<Sesion>(K.sesion),
  guardarSesion: (s: Sesion) => guardar(K.sesion, s),
  yo: () => leer<Yo>(K.yo),
  guardarYo: (y: Yo) => guardar(K.yo, y),
  tareas: async () => (await leer<Tarea[]>(K.tareas)) ?? [],
  guardarTareas: (t: Tarea[]) => guardar(K.tareas, t),
  cola: async () => (await leer<Pendiente[]>(K.cola)) ?? [],
  guardarCola: (c: Pendiente[]) => guardar(K.cola, c),
  async cerrarSesion() {
    // La cola NO se borra: son pagos recibidos que aún deben llegar al servidor.
    await AsyncStorage.multiRemove([K.sesion, K.yo, K.tareas]);
  },
  /** Siguiente consecutivo de recibo. Se guarda antes de usarlo para no repetir números. */
  async siguienteRecibo(yo: Yo): Promise<string> {
    const local = (await leer<number>(K.recibo)) ?? 0;
    const n = Math.max(local, yo.ultimo_recibo) + 1;
    await guardar(K.recibo, n);
    return `${yo.prefijo_recibo}-${String(n).padStart(6, '0')}`;
  },
};
