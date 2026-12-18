import { FlatList, Linking, Pressable, RefreshControl, SafeAreaView, Text, View } from 'react-native';
import { ESTADOS, Tarea } from '../api';
import { pesos } from '../dinero';
import { colores, e } from '../estilos';

interface Props {
  nombre: string;
  tareas: Tarea[];
  pendientes: number;
  conErrores: number;
  cargando: boolean;
  aviso: string;
  onRefrescar: () => void;
  onAbrir: (t: Tarea) => void;
  onSalir: () => void;
  jornada: boolean;
  onJornada: () => void;
}

export function Ruta({ nombre, tareas, pendientes, conErrores, cargando, aviso, onRefrescar, onAbrir, onSalir, jornada, onJornada }: Props) {
  const total = tareas.reduce((s, t) => s + (t.valor_esperado ?? 0), 0);
  const recaudado = tareas.reduce((s, t) => s + (t.recaudado ?? 0), 0);
  const hechas = tareas.filter((t) => t.estado !== 'pendiente' && t.estado !== 'en_camino').length;

  function navegar(t: Tarea) {
    const destino = t.lat != null ? `${t.lat},${t.lon}` : encodeURIComponent(`${t.direccion}, Bogotá`);
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destino}`);
  }

  return (
    <SafeAreaView style={e.pantalla}>
      <View style={e.encabezado}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={e.titulo}>Mi ruta de hoy</Text>
          <Pressable onPress={onSalir}><Text style={e.suave}>Salir</Text></Pressable>
        </View>
        <Text style={e.suave}>{nombre} · {hechas} de {tareas.length} visitas</Text>
        <Text style={e.texto}>Recaudado {pesos(recaudado)} de {pesos(total)}</Text>
        {pendientes > 0 && (
          <Text style={{ color: colores.ambar }}>
            {pendientes} registro{pendientes === 1 ? '' : 's'} pendiente{pendientes === 1 ? '' : 's'} de sincronizar
            {conErrores > 0 ? ` (${conErrores} con error, avisa a la oficina)` : ''}
          </Text>
        )}
        {!!aviso && <Text style={{ color: colores.ambar }}>{aviso}</Text>}
        <Pressable style={[e.boton, { marginTop: 8, backgroundColor: jornada ? colores.rojo : colores.verde }]} onPress={onJornada}>
          <Text style={e.botonTexto}>{jornada ? 'Terminar jornada' : 'Iniciar jornada (compartir ubicación)'}</Text>
        </Pressable>
      </View>
      <FlatList
        data={tareas}
        keyExtractor={(t) => t.id}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={onRefrescar} />}
        renderItem={({ item, index }) => {
          const hecha = item.estado !== 'pendiente' && item.estado !== 'en_camino';
          return (
            <Pressable style={[e.tarjeta, hecha && { opacity: 0.6 }]} onPress={() => onAbrir(item)}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: colores.texto }}>
                {index + 1}. {item.cliente}
                {item.prioridad > 0 && !hecha ? <Text style={{ color: colores.rojo }}>  · en mora</Text> : null}
              </Text>
              <Text style={e.suave}>{item.direccion}, {item.barrio}</Text>
              <Text style={e.suave}>{item.producto} · por cobrar {pesos(item.valor_esperado)}</Text>
              <View style={[e.fila, { marginTop: 8, alignItems: 'center' }]}>
                <Text style={{ color: hecha ? colores.verde : colores.suave, fontWeight: '600' }}>
                  {ESTADOS[item.estado] ?? item.estado}{item.recaudado ? ` · ${pesos(item.recaudado)}` : ''}
                </Text>
                <View style={{ flex: 1 }} />
                <Pressable style={e.botonSec} onPress={() => navegar(item)}><Text style={e.texto}>Cómo llegar</Text></Pressable>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
