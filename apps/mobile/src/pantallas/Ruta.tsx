import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, TextStyle, View } from 'react-native';
import { ESTADOS, Tarea } from '../api';
import { pesos } from '../dinero';
import { colores, sombra } from '../estilos';
import { Cabecera, COLOR_ESTADO, Icono, Insignia, TONO_ESTADO } from '../ui';
import { navegar } from './Inicio';

interface Props {
  tareas: Tarea[];
  cargando: boolean;
  onRefrescar: () => void;
  onAbrir: (t: Tarea) => void;
}

const hecha = (t: Tarea) => t.estado !== 'pendiente' && t.estado !== 'en_camino';
const FILTROS = [['pendientes', 'Pendientes'], ['hechas', 'Visitadas'], ['mora', 'En mora'], ['todas', 'Todas']] as const;

/** Ruta del día con búsqueda y filtros. */
export function Ruta({ tareas, cargando, onRefrescar, onAbrir }: Props) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>('pendientes');
  const [buscar, setBuscar] = useState('');

  const cuentas = {
    pendientes: tareas.filter((t) => !hecha(t)).length,
    hechas: tareas.filter(hecha).length,
    mora: tareas.filter((t) => t.prioridad > 0).length,
    todas: tareas.length,
  };
  const lista = useMemo(() => {
    const b = buscar.trim().toLowerCase();
    return tareas
      .map((t, i) => ({ t, n: i + 1 }))
      .filter(({ t }) => filtro === 'todas' || (filtro === 'pendientes' ? !hecha(t) : filtro === 'hechas' ? hecha(t) : t.prioridad > 0))
      .filter(({ t }) => !b || `${t.cliente} ${t.direccion} ${t.barrio} ${t.documento} ${t.cuenta}`.toLowerCase().includes(b));
  }, [tareas, filtro, buscar]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Cabecera titulo="Mi ruta" subtitulo={`${cuentas.hechas} de ${tareas.length} visitas hechas`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 12 }}>
          <Icono nombre="search" tam={18} color="#cbd5e1" />
          <TextInput value={buscar} onChangeText={setBuscar} placeholder="Buscar cliente, dirección o cédula" placeholderTextColor="#94a3b8"
            style={{ flex: 1, color: 'white', paddingVertical: 11, paddingHorizontal: 8, fontSize: 15, outlineStyle: 'none' } as unknown as TextStyle} />
          {!!buscar && <Pressable onPress={() => setBuscar('')}><Icono nombre="close-circle" tam={18} color="#cbd5e1" /></Pressable>}
        </View>
      </Cabecera>
      {/* Sin flexShrink 0 el navegador encoge la fila de filtros y la lista se monta encima */}
      <View style={{ flexShrink: 0 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
        {FILTROS.map(([k, t]) => (
          <Pressable key={k} onPress={() => setFiltro(k)} style={{
            paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, flexDirection: 'row', gap: 5,
            backgroundColor: filtro === k ? colores.marino : 'white', borderWidth: 1, borderColor: filtro === k ? colores.marino : colores.borde,
          }}>
            <Text style={{ color: filtro === k ? 'white' : colores.texto, fontWeight: '600', fontSize: 13 }}>{t}</Text>
            <Text style={{ color: filtro === k ? '#cbd5e1' : colores.tenue, fontWeight: '600', fontSize: 13 }}>{cuentas[k]}</Text>
          </Pressable>
        ))}
      </ScrollView>
      </View>
      <FlatList
        data={lista}
        keyExtractor={({ t }) => t.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 10 }}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={onRefrescar} />}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', padding: 40, gap: 8 }}>
            <Icono nombre={filtro === 'pendientes' ? 'checkmark-done-circle' : 'search'} tam={40} color={colores.tenue} />
            <Text style={{ color: colores.suave, textAlign: 'center' }}>
              {filtro === 'pendientes' && !buscar ? 'No te quedan visitas pendientes.' : 'No hay visitas con ese filtro.'}
            </Text>
          </View>
        }
        renderItem={({ item: { t, n } }) => {
          const lista = hecha(t);
          return (
            <Pressable onPress={() => onAbrir(t)} style={[{ backgroundColor: 'white', borderRadius: 16, overflow: 'hidden', flexDirection: 'row' }, sombra]}>
              <View style={{ width: 5, backgroundColor: COLOR_ESTADO[t.estado] ?? colores.bordeFuerte }} />
              <View style={{ flex: 1, padding: 14, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: lista ? colores.verdeClaro : '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}>
                    {lista ? <Icono nombre="checkmark" tam={16} color={colores.verde} /> : <Text style={{ color: colores.suave, fontWeight: '700', fontSize: 12 }}>{n}</Text>}
                  </View>
                  <Text style={{ flex: 1, fontWeight: '700', fontSize: 16, color: colores.texto }} numberOfLines={1}>{t.cliente}</Text>
                  {t.prioridad > 0 && !lista && <Insignia texto="Mora" tono="rojo" />}
                  {t.tipo === 'extraordinaria' && <Insignia texto="Especial" tono="violeta" />}
                </View>
                <Text style={{ color: colores.suave }} numberOfLines={1}>{t.direccion} · {t.barrio}</Text>
                <Text style={{ color: colores.suave, fontSize: 13 }} numberOfLines={1}>{t.producto ?? t.nota ?? ''}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 8 }}>
                  {lista
                    ? <Insignia texto={`${ESTADOS[t.estado] ?? t.estado}${t.recaudado ? ` · ${pesos(t.recaudado)}` : ''}`} tono={TONO_ESTADO[t.estado]} />
                    : <Text style={{ color: colores.texto, fontWeight: '800', fontSize: 16 }}>{pesos(t.valor_esperado)}</Text>}
                  <View style={{ flex: 1 }} />
                  {!lista && (
                    <Pressable onPress={() => navegar(t)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: colores.azulClaro }}>
                      <Icono nombre="navigate" tam={14} color={colores.azul} />
                      <Text style={{ color: colores.azul, fontWeight: '700', fontSize: 13 }}>Ir</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
