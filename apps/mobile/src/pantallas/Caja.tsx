import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { llamar } from '../api';
import { pesos } from '../dinero';
import { colores } from '../estilos';
import { Cabecera, Icono, Insignia, Tarjeta } from '../ui';

interface Recibo { id: string; numero_recibo: string; valor: number; cliente: string; recibido_en: string }
interface Dia {
  fecha: string;
  recibos: Recibo[];
  total_efectivo: number;
  cierre: null | { total_entregado: number; diferencia: number };
}

const hora = (f: string) => new Date(f).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' });

/** Mi caja: efectivo recibido hoy y lo que hay que entregar en la oficina. */
export function Caja({ token, pendientes }: { token: string; pendientes: number }) {
  const [dia, setDia] = useState<Dia | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(() => {
    setCargando(true);
    llamar<Dia>('/cierres/mi-dia', token)
      .then((d) => { setDia(d); setError(''); })
      .catch(() => setError('Sin conexión: conéctate para ver el total del día'))
      .finally(() => setCargando(false));
  }, [token]);
  useEffect(cargar, [cargar]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Cabecera titulo="Mi caja" subtitulo="Efectivo recibido hoy" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}>
        <Tarjeta style={{ backgroundColor: colores.marino }}>
          <Text style={{ color: '#cbd5e1' }}>Efectivo a entregar en oficina</Text>
          <Text style={{ color: 'white', fontSize: 34, fontWeight: '800' }}>{dia ? pesos(dia.total_efectivo) : '—'}</Text>
          <Text style={{ color: '#cbd5e1' }}>{dia ? `${dia.recibos.length} recibo${dia.recibos.length === 1 ? '' : 's'}` : ''}</Text>
          {dia?.cierre && (
            <View style={{ marginTop: 6 }}>
              <Insignia tono={dia.cierre.diferencia === 0 ? 'verde' : 'rojo'}
                texto={`Caja cerrada · entregaste ${pesos(dia.cierre.total_entregado)}${dia.cierre.diferencia ? ` (diferencia ${pesos(dia.cierre.diferencia)})` : ''}`} />
            </View>
          )}
        </Tarjeta>
        {pendientes > 0 ? (
          <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colores.rojoClaro, borderRadius: 12, padding: 12 }}>
            <Icono nombre="warning-outline" color={colores.rojo} />
            <Text style={{ color: colores.rojo, flex: 1 }}>
              Tienes {pendientes} registro{pendientes === 1 ? '' : 's'} sin subir. Conéctate antes de ir a la oficina: el cierre no los incluye hasta que lleguen.
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colores.verdeClaro, borderRadius: 12, padding: 12 }}>
            <Icono nombre="cloud-done-outline" color={colores.verde} />
            <Text style={{ color: colores.verde, flex: 1 }}>Todo está sincronizado con la oficina.</Text>
          </View>
        )}
        {!!error && <Text style={{ color: colores.rojo, textAlign: 'center' }}>{error}</Text>}
        {dia && dia.recibos.length > 0 && (
          <>
            <Text style={{ color: colores.texto, fontWeight: '700', fontSize: 16 }}>Recibos de hoy</Text>
            <Tarjeta style={{ gap: 0, paddingVertical: 4 }}>
              {[...dia.recibos].reverse().map((r, i) => (
                <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, gap: 10, borderTopWidth: i ? 1 : 0, borderColor: colores.borde }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colores.verdeClaro, alignItems: 'center', justifyContent: 'center' }}>
                    <Icono nombre="receipt-outline" tam={18} color={colores.verde} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colores.texto, fontWeight: '600' }} numberOfLines={1}>{r.cliente}</Text>
                    <Text style={{ color: colores.suave, fontSize: 12 }}>{r.numero_recibo} · {hora(r.recibido_en)}</Text>
                  </View>
                  <Text style={{ color: colores.texto, fontWeight: '700' }}>{pesos(r.valor)}</Text>
                </View>
              ))}
            </Tarjeta>
          </>
        )}
        {dia && dia.recibos.length === 0 && (
          <Text style={{ color: colores.suave, textAlign: 'center', marginTop: 12 }}>Todavía no has recibido pagos hoy.</Text>
        )}
      </ScrollView>
    </View>
  );
}
