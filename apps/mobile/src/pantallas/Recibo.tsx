import * as Sharing from 'expo-sharing';
import { ComponentRef, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { enLetras, pesos } from '../dinero';
import { colores, e } from '../estilos';
import { BotonIcono, Cabecera, Icono } from '../ui';
import type { DatosRecibo } from './Visita';

/** Recibo como imagen PNG: el botón abre el menú Compartir de Android y el cobrador elige el chat de WhatsApp. */
export function Recibo({ recibo, onListo }: { recibo: DatosRecibo; onListo: () => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [error, setError] = useState('');

  async function compartir() {
    try {
      if (Platform.OS === 'web') {
        await compartirWeb();
        return;
      }
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Enviar recibo' });
    } catch {
      setError('No se pudo generar la imagen del recibo');
    }
  }

  /** Navegador: menú Compartir del celular (iPhone y Android lo soportan) o, si no hay, descarga la imagen. */
  async function compartirWeb() {
    const dataUri = await captureRef(ref, { format: 'png', quality: 1, result: 'data-uri' });
    const blob = await (await fetch(dataUri)).blob();
    const archivo = new File([blob], `recibo-${recibo.numero}.png`, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [archivo] })) {
      await nav.share({ files: [archivo], title: `Recibo ${recibo.numero}` });
    } else {
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = archivo.name;
      a.click();
      setError('Se descargó la imagen del recibo; adjúntala en WhatsApp.');
    }
  }

  const Fila = ({ k, v }: { k: string; v: string | null }) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: '#475569' }}>{k}</Text>
      <Text style={{ color: colores.texto, flexShrink: 1, textAlign: 'right' }}>{v ?? '—'}</Text>
    </View>
  );

  return (
    <View style={e.pantalla}>
      <Cabecera titulo="Recibo generado" subtitulo={`N.º ${recibo.numero} · ${pesos(recibo.valor)}`}
        izquierda={<BotonIcono nombre="close" onPress={onListo} />} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colores.verdeClaro, borderRadius: 12, padding: 12, alignItems: 'center' }}>
          <Icono nombre="checkmark-circle" color={colores.verde} />
          <Text style={{ color: colores.verde, flex: 1 }}>Pago guardado. Envíale el recibo al cliente por WhatsApp.</Text>
        </View>
        <View ref={ref} collapsable={false} style={{ backgroundColor: 'white', padding: 20, borderRadius: 12, gap: 6, borderWidth: 1, borderColor: '#e2e8f0' }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colores.texto, textAlign: 'center' }}>{recibo.encabezado ?? recibo.empresa}</Text>
          {!!recibo.nit && <Text style={{ color: '#475569', textAlign: 'center' }}>NIT {recibo.nit}</Text>}
          <Text style={{ fontWeight: '600', color: colores.texto, textAlign: 'center', marginTop: 6 }}>RECIBO DE CAJA N.º {recibo.numero}</Text>
          <Text style={{ color: '#475569', textAlign: 'center', marginBottom: 8 }}>{recibo.fecha}</Text>
          <Fila k="Cliente" v={recibo.cliente} />
          <Fila k="Documento" v={recibo.documento} />
          <Fila k="Cuenta" v={recibo.cuenta} />
          <Fila k="Producto" v={recibo.producto} />
          <View style={{ height: 1, backgroundColor: '#e2e8f0', marginVertical: 6 }} />
          <Text style={{ fontSize: 24, fontWeight: '700', color: colores.texto, textAlign: 'center' }}>{pesos(recibo.valor)}</Text>
          <Text style={{ color: '#475569', textAlign: 'center' }}>{enLetras(recibo.valor)}</Text>
          <View style={{ height: 1, backgroundColor: '#e2e8f0', marginVertical: 6 }} />
          <Fila k="Medio de pago" v="Efectivo" />
          <Fila k="Saldo pendiente" v={pesos(recibo.saldo)} />
          <Fila k="Recibió" v={recibo.cobrador} />
          {!!recibo.pie && <Text style={{ color: '#475569', textAlign: 'center', marginTop: 10, fontSize: 12 }}>{recibo.pie}</Text>}
        </View>
        {!!error && <Text style={e.error}>{error}</Text>}
        <Pressable style={[e.boton, { backgroundColor: '#16a34a' }]} onPress={compartir}>
          <Icono nombre="logo-whatsapp" color="white" />
          <Text style={e.botonTexto}>{Platform.OS === 'web' ? 'Compartir o descargar recibo' : 'Compartir recibo (WhatsApp)'}</Text>
        </Pressable>
        <Pressable style={e.botonSec} onPress={onListo}><Text style={{ color: colores.texto, fontWeight: '600' }}>Seguir con la ruta</Text></Pressable>
      </ScrollView>
    </View>
  );
}
