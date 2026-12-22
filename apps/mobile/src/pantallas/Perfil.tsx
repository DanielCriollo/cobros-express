import { Pressable, ScrollView, Text, View } from 'react-native';
import { Yo } from '../api';
import { colores } from '../estilos';
import { Cabecera, Icono, NombreIcono, Tarjeta } from '../ui';

interface Props {
  nombre: string;
  yo: Yo | null;
  pendientes: number;
  conErrores: number;
  jornada: boolean;
  onSincronizar: () => void;
  onSalir: () => void;
}

/** Perfil: datos del cobrador, estado de sincronización y cierre de sesión. */
export function Perfil({ nombre, yo, pendientes, conErrores, jornada, onSincronizar, onSalir }: Props) {
  const iniciales = nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Cabecera titulo="Mi perfil" subtitulo={yo?.empresa.nombre} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Tarjeta style={{ alignItems: 'center', paddingVertical: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colores.azul, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontSize: 26, fontWeight: '800' }}>{iniciales}</Text>
          </View>
          <Text style={{ color: colores.texto, fontSize: 20, fontWeight: '700', marginTop: 6 }}>{nombre}</Text>
          <Text style={{ color: colores.suave }}>Cobrador · recibos {yo?.prefijo_recibo ?? '—'}</Text>
        </Tarjeta>
        <Tarjeta style={{ gap: 0, paddingVertical: 4 }}>
          <Fila icono="business-outline" t="Empresa" v={yo?.empresa.nombre ?? '—'} />
          <Fila icono="receipt-outline" t="Último recibo" v={yo ? `${yo.prefijo_recibo}-${String(yo.ultimo_recibo).padStart(6, '0')}` : '—'} />
          <Fila icono="location-outline" t="Ubicación" v={jornada ? 'Compartiendo (jornada activa)' : 'Apagada'} />
          <Fila icono={pendientes ? 'sync-outline' : 'cloud-done-outline'} t="Sincronización"
            v={pendientes ? `${pendientes} pendiente${pendientes === 1 ? '' : 's'}${conErrores ? ` (${conErrores} con error)` : ''}` : 'Al día'} />
        </Tarjeta>
        <Pressable onPress={onSincronizar} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colores.bordeFuerte }}>
          <Icono nombre="refresh" color={colores.azul} />
          <Text style={{ color: colores.azul, fontWeight: '700' }}>Sincronizar ahora</Text>
        </Pressable>
        <Pressable onPress={onSalir} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.rojoClaro, borderRadius: 12, padding: 14 }}>
          <Icono nombre="log-out-outline" color={colores.rojo} />
          <Text style={{ color: colores.rojo, fontWeight: '700' }}>Cerrar sesión</Text>
        </Pressable>
        <Text style={{ color: colores.tenue, textAlign: 'center', fontSize: 12 }}>Cobros Express · versión 1.1</Text>
      </ScrollView>
    </View>
  );
}

function Fila({ icono, t, v }: { icono: NombreIcono; t: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      <Icono nombre={icono} color={colores.suave} />
      <Text style={{ color: colores.suave, flex: 1 }}>{t}</Text>
      <Text style={{ color: colores.texto, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{v}</Text>
    </View>
  );
}
