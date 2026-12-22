import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Tarea } from '../api';
import { pesos } from '../dinero';
import { colores, sombra } from '../estilos';
import { Mapa } from '../mapa/Mapa';
import { distancia, largo, ordenSugerido, Punto, textoDistancia } from '../mapa/orden';
import type { PuntoMapa } from '../mapa/tipos';
import { BotonIcono, Cabecera, COLOR_ESTADO, Icono, Insignia } from '../ui';
import { navegar } from './Inicio';

const hecha = (t: Tarea) => t.estado !== 'pendiente' && t.estado !== 'en_camino';
type ConPunto = Tarea & { lat: number; lon: number };

/** Mapa de la ruta: todos los puntos del día, dónde está el cobrador y el orden sugerido por cercanía. */
export function MapaRuta({ tareas, onAbrir }: { tareas: Tarea[]; onAbrir: (t: Tarea) => void }) {
  const [yo, setYo] = useState<Punto | null>(null);
  const [buscando, setBuscando] = useState(true);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);

  const ubicar = useCallback(async () => {
    setBuscando(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setSinPermiso(true); return; }
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((r) => setTimeout(() => r(null), 10_000)),
      ]);
      if (pos) { setYo({ lat: pos.coords.latitude, lon: pos.coords.longitude }); setSinPermiso(false); }
    } catch {
      setSinPermiso(true);
    } finally {
      setBuscando(false);
    }
  }, []);
  useEffect(() => { ubicar(); }, [ubicar]);

  const conPunto = useMemo(() => tareas.filter((t): t is ConPunto => t.lat != null && t.lon != null), [tareas]);
  const orden = useMemo(() => ordenSugerido(yo, conPunto.filter((t) => !hecha(t))), [yo, conPunto]);
  const total = useMemo(() => largo(yo, orden), [yo, orden]);
  const siguiente = orden[0];
  const actual = conPunto.find((t) => t.id === elegida) ?? siguiente;
  const posicion = actual ? orden.indexOf(actual) : -1;

  const puntos = useMemo<PuntoMapa[]>(() => [
    ...conPunto.filter(hecha).map((t) => ({
      id: t.id, lat: t.lat, lon: t.lon, n: null, titulo: t.cliente, detalle: t.direccion, color: COLOR_ESTADO[t.estado] ?? colores.tenue,
    })),
    ...orden.map((t, i) => ({
      id: t.id, lat: t.lat, lon: t.lon, n: i + 1, titulo: t.cliente, detalle: t.direccion,
      color: t.prioridad > 0 ? colores.rojo : colores.azul, siguiente: t.id === (actual?.id ?? siguiente?.id),
    })),
  ], [conPunto, orden, actual, siguiente]);
  const trazo = useMemo<Array<[number, number]>>(
    () => [...(yo ? [[yo.lat, yo.lon] as [number, number]] : []), ...orden.map((t) => [t.lat, t.lon] as [number, number])],
    [yo, orden]);

  /** Abre Google Maps con las próximas paradas (Google acepta hasta 9 intermedias). */
  function recorridoGoogle() {
    const tramo = orden.slice(0, 10);
    if (!tramo.length) return;
    const destino = tramo[tramo.length - 1];
    const intermedias = tramo.slice(0, -1).map((t) => `${t.lat},${t.lon}`).join('|');
    const url = 'https://www.google.com/maps/dir/?api=1&travelmode=driving'
      + (yo ? `&origin=${yo.lat},${yo.lon}` : '')
      + `&destination=${destino.lat},${destino.lon}`
      + (intermedias ? `&waypoints=${encodeURIComponent(intermedias)}` : '');
    Linking.openURL(url);
  }

  const hechas = tareas.filter(hecha).length;
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Cabecera titulo="Mapa de la ruta"
        subtitulo={`${orden.length} por visitar · ${hechas} hechas${orden.length > 1 ? ` · recorrido ≈ ${textoDistancia(total)}` : ''}`}
        derecha={buscando ? <ActivityIndicator color="white" /> : <BotonIcono nombre="locate" onPress={() => { setElegida(null); ubicar(); }} />} />
      <View style={{ flex: 1 }}>
        <Mapa yo={yo} puntos={puntos} trazo={trazo} onElegir={setElegida} />
        {sinPermiso && (
          <View style={{ position: 'absolute', top: 10, left: 10, right: 10, backgroundColor: colores.ambarClaro, borderRadius: 10, padding: 10, flexDirection: 'row', gap: 8 }}>
            <Icono nombre="location-outline" color={colores.ambar} tam={18} />
            <Text style={{ color: colores.ambar, flex: 1, fontSize: 13 }}>
              Sin tu ubicación el orden empieza por la primera visita. Activa la ubicación y toca el botón de arriba.
            </Text>
          </View>
        )}
      </View>

      <View style={[{ backgroundColor: 'white', borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: -16, maxHeight: '48%' }, sombra]}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {actual && !hecha(actual) ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Insignia texto={actual.id === siguiente?.id ? 'Siguiente parada' : `Parada ${posicion + 1}`} tono="azul" />
                {actual.prioridad > 0 && <Insignia texto="En mora" tono="rojo" />}
                <View style={{ flex: 1 }} />
                {yo && <Text style={{ color: colores.suave, fontWeight: '600' }}>a {textoDistancia(distancia(yo, actual))}</Text>}
              </View>
              <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 17 }}>{actual.cliente}</Text>
              <Text style={{ color: colores.suave }}>{actual.direccion}, {actual.barrio}</Text>
              <Text style={{ color: colores.texto, fontWeight: '700' }}>Por cobrar {pesos(actual.valor_esperado)}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => navegar(actual)} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 12, paddingVertical: 11 }}>
                  <Icono nombre="navigate-outline" tam={18} color={colores.azul} />
                  <Text style={{ color: colores.azul, fontWeight: '700' }}>Cómo llegar</Text>
                </Pressable>
                <Pressable onPress={() => onAbrir(actual)} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.azul, borderRadius: 12, paddingVertical: 11 }}>
                  <Icono nombre="create-outline" tam={18} color="white" />
                  <Text style={{ color: 'white', fontWeight: '700' }}>Registrar</Text>
                </Pressable>
              </View>
            </>
          ) : actual ? (
            <Text style={{ color: colores.suave }}>{actual.cliente}: visita ya registrada.</Text>
          ) : (
            <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
              <Icono nombre="checkmark-circle" tam={36} color={colores.verde} />
              <Text style={{ color: colores.texto, fontWeight: '700' }}>No quedan visitas pendientes</Text>
            </View>
          )}

          {orden.length > 1 && (
            <Pressable onPress={recorridoGoogle} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.marino, borderRadius: 12, paddingVertical: 12 }}>
              <Icono nombre="map-outline" tam={18} color="white" />
              <Text style={{ color: 'white', fontWeight: '700' }}>Abrir las próximas {Math.min(10, orden.length)} paradas en Google Maps</Text>
            </Pressable>
          )}

          {orden.length > 0 && <Text style={{ color: colores.suave, fontWeight: '700', fontSize: 12, marginTop: 4 }}>ORDEN SUGERIDO (MÁS CERCANO PRIMERO)</Text>}
          {orden.map((t, i) => {
            const desde = i === 0 ? yo : orden[i - 1];
            return (
              <Pressable key={t.id} onPress={() => setElegida(t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: t.prioridad > 0 ? colores.rojo : colores.azul, alignItems: 'center', justifyContent: 'center', borderWidth: t.id === actual?.id ? 2 : 0, borderColor: colores.marino }}>
                  <Text style={{ color: 'white', fontWeight: '700', fontSize: 12 }}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colores.texto, fontWeight: '600' }} numberOfLines={1}>{t.cliente}</Text>
                  <Text style={{ color: colores.suave, fontSize: 12 }} numberOfLines={1}>{t.barrio} · {pesos(t.valor_esperado)}</Text>
                </View>
                {desde && <Text style={{ color: colores.tenue, fontSize: 12 }}>{textoDistancia(distancia(desde, t))}</Text>}
              </Pressable>
            );
          })}
          {tareas.length > conPunto.length && (
            <Text style={{ color: colores.tenue, fontSize: 12 }}>{tareas.length - conPunto.length} visitas no tienen ubicación y no salen en el mapa.</Text>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
