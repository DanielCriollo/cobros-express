import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { RESULTADOS, RESULTADOS_CON_PAGO, Tarea, VisitaDto, Yo } from '../api';
import { almacen } from '../almacen';
import { pesos } from '../dinero';
import { colores, e } from '../estilos';
import { BotonIcono, Cabecera, Icono, Insignia, Tarjeta } from '../ui';

export interface DatosRecibo {
  numero: string;
  fecha: string;
  empresa: string;
  nit: string | null;
  encabezado: string | null;
  pie: string | null;
  cliente: string;
  documento: string | null;
  cuenta: string | null;
  producto: string | null;
  valor: number;
  saldo: number;
  cobrador: string;
}

interface Props {
  tarea: Tarea;
  yo: Yo;
  onCancelar: () => void;
  onGuardar: (visita: VisitaDto, foto: string | null, recibo: DatosRecibo | null) => void;
}

const soloNumeros = (s: string) => Number(s.replace(/\D/g, '') || 0);

async function ubicacionRapida(): Promise<{ lat: number; lon: number } | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((r) => setTimeout(() => r(null), 6000)),
    ]);
    return pos ? { lat: pos.coords.latitude, lon: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export function Visita({ tarea, yo, onCancelar, onGuardar }: Props) {
  const resultados = yo.empresa.config.resultados_visita ?? Object.keys(RESULTADOS);
  const fotoObligatoria = !!yo.empresa.config.evidencia_obligatoria;
  const [resultado, setResultado] = useState<string | null>(null);
  const [valor, setValor] = useState('');
  const [promesaFecha, setPromesaFecha] = useState('');
  const [promesaValor, setPromesaValor] = useState('');
  const [nota, setNota] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const conPago = resultado != null && RESULTADOS_CON_PAGO.includes(resultado);

  function elegir(r: string) {
    setResultado(r);
    setError('');
    if (r === 'pago_completo') setValor(String(Math.min(tarea.valor_esperado ?? 0, tarea.saldo)));
    if (r === 'abono') setValor('');
  }

  async function tomarFoto() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return setError('Se necesita permiso de cámara para la foto');
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.7 });
    if (r.canceled) return;
    // Se reduce a 1280 px de ancho y JPG comprimido (unos 200 KB) para que suba rápido con mala señal
    const img = await ImageManipulator.manipulate(r.assets[0].uri).resize({ width: 1280 }).renderAsync();
    const guardada = await img.saveAsync({ compress: 0.6, format: SaveFormat.JPEG });
    setFoto(guardada.uri);
  }

  async function guardar() {
    if (!resultado) return setError('Elige el resultado de la visita');
    const monto = soloNumeros(valor);
    if (conPago) {
      if (monto <= 0) return setError('Escribe el valor recibido');
      if (monto > tarea.saldo) return setError(`El valor no puede ser mayor que el saldo (${pesos(tarea.saldo)})`);
      if (fotoObligatoria && !foto) return setError('Esta empresa exige foto de evidencia');
    }
    if (resultado === 'promete_pagar' && !/^\d{4}-\d{2}-\d{2}$/.test(promesaFecha)) {
      return setError('Escribe la fecha de la promesa como AAAA-MM-DD');
    }
    setGuardando(true);
    const ahora = new Date().toISOString();
    const punto = await ubicacionRapida();
    const numero = conPago ? await almacen.siguienteRecibo(yo) : null;
    const visita: VisitaDto = {
      id: Crypto.randomUUID(),
      tarea_id: tarea.id,
      registrada_en: ahora,
      lat: punto?.lat ?? null,
      lon: punto?.lon ?? null,
      resultado,
      nota: nota.trim() || null,
      promesa_fecha: resultado === 'promete_pagar' ? promesaFecha : null,
      promesa_valor: resultado === 'promete_pagar' && promesaValor ? soloNumeros(promesaValor) : null,
      pago: conPago && numero ? { id: Crypto.randomUUID(), valor: monto, numero_recibo: numero, recibido_en: ahora } : null,
    };
    const recibo: DatosRecibo | null = visita.pago ? {
      numero: visita.pago.numero_recibo,
      fecha: new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' }),
      empresa: yo.empresa.nombre,
      nit: yo.empresa.nit,
      encabezado: yo.empresa.config.recibo?.encabezado ?? null,
      pie: yo.empresa.config.recibo?.pie ?? null,
      cliente: tarea.cliente,
      documento: tarea.documento,
      cuenta: tarea.cuenta,
      producto: tarea.producto,
      valor: monto,
      saldo: tarea.saldo - monto,
      cobrador: yo.nombre,
    } : null;
    onGuardar(visita, foto, recibo);
  }

  return (
    <View style={e.pantalla}>
      <Cabecera titulo={tarea.cliente} subtitulo={`${tarea.cuenta ?? ''} · ${tarea.producto ?? ''}`}
        izquierda={<BotonIcono nombre="arrow-back" onPress={onCancelar} />} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
        <Tarjeta>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={e.suave}>Por cobrar hoy</Text>
              <Text style={{ color: colores.texto, fontSize: 22, fontWeight: '800' }}>{pesos(tarea.valor_esperado)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={e.suave}>Saldo total</Text>
              <Text style={{ color: colores.texto, fontSize: 22, fontWeight: '800' }}>{pesos(tarea.saldo)}</Text>
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: colores.borde, marginVertical: 6 }} />
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Icono nombre="location-outline" tam={16} color={colores.suave} />
            <Text style={[e.suave, { flex: 1 }]}>{tarea.direccion}, {tarea.barrio}</Text>
          </View>
          {!!tarea.telefono && (
            <Pressable onPress={() => Linking.openURL(`tel:${tarea.telefono}`)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icono nombre="call-outline" tam={16} color={colores.azul} />
              <Text style={{ color: colores.azul, fontWeight: '600' }}>{tarea.telefono}</Text>
            </Pressable>
          )}
          {!!tarea.documento && <Text style={e.suave}>CC {tarea.documento}</Text>}
          {!!tarea.nota && <Insignia texto={tarea.nota} tono="ambar" />}
        </Tarjeta>

        <Text style={e.subtitulo}>Resultado de la visita</Text>
        <View style={e.fila}>
          {resultados.map((r) => (
            <Pressable key={r} style={[e.chip, resultado === r && e.chipActivo]} onPress={() => elegir(r)}>
              <Text style={{ color: resultado === r ? colores.azul : colores.texto, fontWeight: '600' }}>{RESULTADOS[r] ?? r}</Text>
            </Pressable>
          ))}
        </View>

        {conPago && (
          <>
            <Text style={e.subtitulo}>Valor recibido en efectivo</Text>
            <TextInput style={e.input} value={valor} onChangeText={setValor} keyboardType="number-pad" placeholder="0" placeholderTextColor="#64748b" />
            {soloNumeros(valor) > 0 && <Text style={e.suave}>{pesos(soloNumeros(valor))} · saldo después {pesos(tarea.saldo - soloNumeros(valor))}</Text>}
          </>
        )}

        {resultado === 'promete_pagar' && (
          <>
            <Text style={e.subtitulo}>Promesa de pago</Text>
            <TextInput style={e.input} value={promesaFecha} onChangeText={setPromesaFecha} placeholder="Fecha AAAA-MM-DD" placeholderTextColor="#64748b" />
            <TextInput style={e.input} value={promesaValor} onChangeText={setPromesaValor} keyboardType="number-pad" placeholder="Valor prometido" placeholderTextColor="#64748b" />
          </>
        )}

        <Text style={e.subtitulo}>Evidencia{fotoObligatoria && conPago ? ' (obligatoria)' : ' (opcional)'}</Text>
        <Pressable style={e.botonSec} onPress={tomarFoto}>
          <Icono nombre="camera-outline" tam={18} color={colores.azul} />
          <Text style={{ color: colores.azul, fontWeight: '600' }}>{foto ? 'Tomar otra foto' : 'Tomar foto (dinero, comprobante o fachada)'}</Text>
        </Pressable>
        {foto && <Image source={{ uri: foto }} style={{ width: '100%', height: 200, borderRadius: 8 }} resizeMode="cover" />}

        <Text style={e.subtitulo}>Nota</Text>
        <TextInput style={[e.input, { minHeight: 70 }]} value={nota} onChangeText={setNota} multiline placeholder="Opcional" placeholderTextColor="#64748b" />

        {!!error && <Text style={e.error}>{error}</Text>}
        <Pressable style={e.boton} onPress={guardar} disabled={guardando}>
          <Icono nombre={conPago ? 'receipt-outline' : 'checkmark'} color="white" />
          <Text style={e.botonTexto}>{guardando ? 'Guardando…' : conPago ? 'Guardar y generar recibo' : 'Guardar visita'}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
