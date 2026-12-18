// Ubicación del cobrador durante la jornada.
// Android (APK): tarea en segundo plano con servicio en primer plano ("Jornada activa"), sigue con la pantalla apagada.
// Navegador: se envía mientras la página esté abierta.
// Las posiciones se guardan en el teléfono y se suben en lotes cuando hay señal.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { API } from './api';

const TAREA = 'cobros-ubicacion';
const K_POS = 'posiciones_pendientes';
const K_JORNADA = 'jornada_activa';

interface Posicion { registrada_en: string; lat: number; lon: number; precision_m: number | null; bateria: number | null }

let vigilancia: Location.LocationSubscription | null = null;

async function bateria(): Promise<number | null> {
  try {
    const b = await Battery.getBatteryLevelAsync();
    return b >= 0 ? Math.round(b * 100) : null;
  } catch {
    return null;
  }
}

async function guardar(locs: Location.LocationObject[]) {
  if (!locs.length) return;
  const nivel = await bateria();
  const nuevas: Posicion[] = locs.map((l) => ({
    registrada_en: new Date(l.timestamp).toISOString(),
    lat: l.coords.latitude,
    lon: l.coords.longitude,
    precision_m: l.coords.accuracy ?? null,
    bateria: nivel,
  }));
  const previas: Posicion[] = JSON.parse((await AsyncStorage.getItem(K_POS)) ?? '[]');
  // Máximo 2.000 guardadas (unos dos días sin señal); se descartan las más viejas
  await AsyncStorage.setItem(K_POS, JSON.stringify([...previas, ...nuevas].slice(-2000)));
  await enviarPosiciones();
}

/** Sube las posiciones guardadas. Usa el token de la sesión guardada (funciona también en segundo plano). */
export async function enviarPosiciones() {
  const sesion = JSON.parse((await AsyncStorage.getItem('sesion')) ?? 'null') as { token: string } | null;
  if (!sesion) return;
  const pendientes: Posicion[] = JSON.parse((await AsyncStorage.getItem(K_POS)) ?? '[]');
  if (!pendientes.length) return;
  const lote = pendientes.slice(0, 500);
  try {
    const r = await fetch(`${API}/posiciones`, {
      method: 'POST',
      headers: { authorization: `Bearer ${sesion.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(lote),
    });
    if (!r.ok) return;
    const actuales: Posicion[] = JSON.parse((await AsyncStorage.getItem(K_POS)) ?? '[]');
    await AsyncStorage.setItem(K_POS, JSON.stringify(actuales.slice(lote.length)));
  } catch {
    // sin señal: se reintenta con la siguiente posición
  }
}

if (Platform.OS !== 'web') {
  // Debe definirse al cargar la app (index.ts), no dentro de un componente
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREA, async ({ data, error }) => {
    if (error || !data) return;
    await guardar(data.locations);
  });
}

export async function jornadaActiva(): Promise<boolean> {
  return (await AsyncStorage.getItem(K_JORNADA)) === '1';
}

/** Devuelve null si arrancó, o el motivo si no se pudo. */
export async function iniciarJornada(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'Se necesita permiso de ubicación para iniciar la jornada';
  if (Platform.OS === 'web') {
    vigilancia?.remove();
    vigilancia = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 60_000, distanceInterval: 50 },
      (l) => { guardar([l]); },
    );
  } else {
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) return 'Activa la ubicación "Permitir todo el tiempo" en los ajustes de la app';
    await Location.startLocationUpdatesAsync(TAREA, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 60_000,
      distanceInterval: 50,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'Jornada activa',
        notificationBody: 'Cobros Express está compartiendo tu ubicación con la oficina',
      },
    });
  }
  await AsyncStorage.setItem(K_JORNADA, '1');
  // Primera posición de inmediato, para que el admin vea al cobrador apenas empieza
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then((l) => guardar([l])).catch(() => {});
  return null;
}

/** En el navegador, al recargar la página hay que volver a vigilar si la jornada seguía activa. */
export async function reanudarSiHaceFalta() {
  if (Platform.OS === 'web' && (await jornadaActiva()) && !vigilancia) await iniciarJornada();
}

export async function terminarJornada() {
  if (Platform.OS === 'web') {
    vigilancia?.remove();
    vigilancia = null;
  } else if (await Location.hasStartedLocationUpdatesAsync(TAREA).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(TAREA);
  }
  await AsyncStorage.removeItem(K_JORNADA);
  await enviarPosiciones();
}
