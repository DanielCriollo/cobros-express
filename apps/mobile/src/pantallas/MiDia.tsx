import { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, Text, View } from 'react-native';
import { llamar } from '../api';
import { pesos } from '../dinero';
import { colores, e } from '../estilos';

interface Recibo { id: string; numero_recibo: string; valor: number; cliente: string; recibido_en: string }
interface Dia {
  fecha: string;
  recibos: Recibo[];
  total_efectivo: number;
  cierre: null | { total_entregado: number; diferencia: number };
}

/** Resumen al terminar la jornada: lo que el cobrador debe entregar en oficina. */
export function MiDia({ token, pendientes, onVolver }: { token: string; pendientes: number; onVolver: () => void }) {
  const [dia, setDia] = useState<Dia | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    llamar<Dia>('/cierres/mi-dia', token).then(setDia).catch(() => setError('Sin conexión: conéctate para ver el total del día'));
  }, [token]);

  return (
    <SafeAreaView style={e.pantalla}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 44, gap: 10 }}>
        <Text style={e.titulo}>Jornada terminada</Text>
        {pendientes > 0 ? (
          <Text style={{ color: colores.rojo, fontWeight: '600' }}>
            Tienes {pendientes} registro{pendientes === 1 ? '' : 's'} sin sincronizar. Conéctate a internet antes de ir a la oficina:
            el cierre de caja no los incluye hasta que lleguen.
          </Text>
        ) : (
          <Text style={{ color: colores.verde }}>Todo está sincronizado.</Text>
        )}
        {!!error && <Text style={e.error}>{error}</Text>}
        {dia && (
          <>
            <View style={[e.tarjeta, { marginHorizontal: 0 }]}>
              <Text style={e.suave}>Efectivo a entregar en oficina</Text>
              <Text style={{ fontSize: 28, fontWeight: '700', color: colores.texto }}>{pesos(dia.total_efectivo)}</Text>
              <Text style={e.suave}>{dia.recibos.length} recibo{dia.recibos.length === 1 ? '' : 's'} · {dia.fecha}</Text>
              {dia.cierre && (
                <Text style={{ color: dia.cierre.diferencia === 0 ? colores.verde : colores.rojo, marginTop: 6 }}>
                  Caja cerrada: entregaste {pesos(dia.cierre.total_entregado)}
                  {dia.cierre.diferencia !== 0 ? ` (diferencia ${pesos(dia.cierre.diferencia)})` : ''}
                </Text>
              )}
            </View>
            {dia.recibos.map((r) => (
              <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#e2e8f0' }}>
                <Text style={e.texto}>{r.numero_recibo} · {r.cliente}</Text>
                <Text style={e.texto}>{pesos(r.valor)}</Text>
              </View>
            ))}
          </>
        )}
        <Pressable style={e.botonSec} onPress={onVolver}><Text style={e.texto}>Volver a la ruta</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
