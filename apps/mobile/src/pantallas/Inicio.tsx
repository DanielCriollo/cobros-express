import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Tarea } from '../api';
import { pesos } from '../dinero';
import { colores } from '../estilos';
import { Barra, Cabecera, Icono, Insignia, Tarjeta, fechaHoy, porcentaje, saludo } from '../ui';

export interface DiaAgenda { fecha: string; tareas: number; esperado: number }

interface Props {
  nombre: string;
  empresa: string;
  tareas: Tarea[];
  agenda: DiaAgenda[];
  pendientes: number;
  conErrores: number;
  cargando: boolean;
  aviso: string;
  jornada: boolean;
  onJornada: () => void;
  onRefrescar: () => void;
  onAbrir: (t: Tarea) => void;
  onIrRuta: () => void;
}

const hecha = (t: Tarea) => t.estado !== 'pendiente' && t.estado !== 'en_camino';

export function navegar(t: Tarea) {
  const destino = t.lat != null ? `${t.lat},${t.lon}` : encodeURIComponent(`${t.direccion}, Pasto, Nariño`);
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destino}`);
}

/** Pantalla de inicio: resumen del día, jornada, siguiente visita y agenda. */
export function Inicio(p: Props) {
  const total = p.tareas.reduce((s, t) => s + (t.valor_esperado ?? 0), 0);
  const recaudado = p.tareas.reduce((s, t) => s + (t.recaudado ?? 0), 0);
  const hechas = p.tareas.filter(hecha).length;
  const conPago = p.tareas.filter((t) => t.estado === 'cobrado' || t.estado === 'abono').length;
  const enMora = p.tareas.filter((t) => t.prioridad > 0 && !hecha(t)).length;
  const siguiente = p.tareas.find((t) => !hecha(t));

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Cabecera titulo={`${saludo()}, ${p.nombre.split(' ')[0]}`} subtitulo={`${fechaHoy()} · ${p.empresa}`}>
        <Pressable onPress={p.onJornada} style={{
          flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 14,
          backgroundColor: p.jornada ? 'rgba(5,150,105,0.18)' : 'rgba(255,255,255,0.08)',
          borderWidth: 1, borderColor: p.jornada ? '#34d399' : 'rgba(255,255,255,0.15)',
        }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: p.jornada ? '#059669' : '#2563eb' }}>
            <Icono nombre={p.jornada ? 'radio' : 'play'} color="white" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'white', fontWeight: '700', fontSize: 15 }}>{p.jornada ? 'Jornada en curso' : 'Iniciar jornada'}</Text>
            <Text style={{ color: '#cbd5e1', fontSize: 12 }}>
              {p.jornada ? 'La oficina ve tu ubicación. Toca para terminar.' : 'Activa la ubicación para que la oficina te vea.'}
            </Text>
          </View>
          <Icono nombre="chevron-forward" color="#cbd5e1" />
        </Pressable>
      </Cabecera>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={p.cargando} onRefresh={p.onRefrescar} />}>
        {(p.pendientes > 0 || !!p.aviso) && (
          <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colores.ambarClaro, borderRadius: 12, padding: 12, alignItems: 'center' }}>
            <Icono nombre={p.aviso ? 'cloud-offline-outline' : 'sync-outline'} color={colores.ambar} />
            <Text style={{ color: colores.ambar, flex: 1, fontSize: 13 }}>
              {p.aviso || `${p.pendientes} registro${p.pendientes === 1 ? '' : 's'} esperando señal para subir`}
              {p.conErrores > 0 ? ` · ${p.conErrores} con error, avisa a la oficina` : ''}
            </Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Tarjeta style={{ flex: 1 }}>
            <Text style={{ color: colores.suave, fontSize: 13 }}>Visitas</Text>
            <Text style={{ color: colores.texto, fontSize: 24, fontWeight: '800' }}>{hechas}<Text style={{ color: colores.tenue, fontSize: 18 }}> / {p.tareas.length}</Text></Text>
            <Barra valor={porcentaje(hechas, p.tareas.length)} />
            <Text style={{ color: colores.suave, fontSize: 12 }}>{enMora} en mora por visitar</Text>
          </Tarjeta>
          <Tarjeta style={{ flex: 1 }}>
            <Text style={{ color: colores.suave, fontSize: 13 }}>Recaudado</Text>
            <Text style={{ color: colores.verde, fontSize: 22, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>{pesos(recaudado)}</Text>
            <Barra valor={porcentaje(recaudado, total)} color={colores.verde} />
            <Text style={{ color: colores.suave, fontSize: 12 }}>{porcentaje(recaudado, total)}% de {pesos(total)}</Text>
          </Tarjeta>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Mini icono="cash-outline" color={colores.verde} valor={String(conPago)} texto="con pago" />
          <Mini icono="time-outline" color={colores.ambar} valor={String(p.tareas.filter((t) => t.estado === 'promesa').length)} texto="promesas" />
          <Mini icono="close-circle-outline" color={colores.rojo} valor={String(p.tareas.filter((t) => t.estado === 'no_pago').length)} texto="sin pago" />
        </View>

        <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 16, marginTop: 4 }}>Siguiente visita</Text>
        {siguiente ? (
          <Tarjeta>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 17, flex: 1 }}>{siguiente.cliente}</Text>
              {siguiente.prioridad > 0 && <Insignia texto="En mora" tono="rojo" />}
            </View>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icono nombre="location-outline" tam={16} color={colores.suave} />
              <Text style={{ color: colores.suave, flex: 1 }}>{siguiente.direccion}, {siguiente.barrio}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icono nombre="cube-outline" tam={16} color={colores.suave} />
              <Text style={{ color: colores.suave, flex: 1 }}>{siguiente.producto ?? siguiente.nota ?? '—'}</Text>
            </View>
            <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 18, marginTop: 4 }}>Por cobrar {pesos(siguiente.valor_esperado)}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable onPress={() => navegar(siguiente)} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 12, paddingVertical: 11 }}>
                <Icono nombre="navigate-outline" tam={18} color={colores.azul} />
                <Text style={{ color: colores.azul, fontWeight: '700' }}>Cómo llegar</Text>
              </Pressable>
              <Pressable onPress={() => p.onAbrir(siguiente)} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.azul, borderRadius: 12, paddingVertical: 11 }}>
                <Icono nombre="create-outline" tam={18} color="white" />
                <Text style={{ color: 'white', fontWeight: '700' }}>Registrar</Text>
              </Pressable>
            </View>
          </Tarjeta>
        ) : (
          <Tarjeta style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Icono nombre="checkmark-circle" tam={40} color={colores.verde} />
            <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 16 }}>{p.tareas.length ? '¡Ruta terminada!' : 'No tienes visitas hoy'}</Text>
            <Text style={{ color: colores.suave, textAlign: 'center' }}>{p.tareas.length ? 'Revisa tu caja y entrega el efectivo en la oficina.' : 'Desliza hacia abajo para actualizar.'}</Text>
          </Tarjeta>
        )}
        <Pressable onPress={p.onIrRuta} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 }}>
          <Text style={{ color: colores.azul, fontWeight: '700' }}>Ver toda la ruta ({p.tareas.length - hechas} pendientes)</Text>
          <Icono nombre="arrow-forward" tam={16} color={colores.azul} />
        </Pressable>

        {p.agenda.length > 0 && (
          <>
            <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 16, marginTop: 4 }}>Próximos días</Text>
            <Tarjeta style={{ gap: 0, paddingVertical: 6 }}>
              {p.agenda.map((d, i) => (
                <View key={d.fecha} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: colores.borde }}>
                  <Text style={{ color: colores.texto, flex: 1, fontWeight: '600' }}>{diaCorto(d.fecha)}</Text>
                  <Text style={{ color: colores.suave, marginRight: 12 }}>{d.tareas} visitas</Text>
                  <Text style={{ color: colores.texto, fontWeight: '700' }}>{pesos(d.esperado)}</Text>
                </View>
              ))}
            </Tarjeta>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Mini({ icono, color, valor, texto }: { icono: Parameters<typeof Icono>[0]['nombre']; color: string; valor: string; texto: string }) {
  return (
    <Tarjeta style={{ flex: 1, alignItems: 'center', paddingVertical: 12, gap: 2 }}>
      <Icono nombre={icono} color={color} />
      <Text style={{ color: colores.texto, fontWeight: '800', fontSize: 18 }}>{valor}</Text>
      <Text style={{ color: colores.suave, fontSize: 12 }}>{texto}</Text>
    </Tarjeta>
  );
}

function diaCorto(iso: string) {
  const t = new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
