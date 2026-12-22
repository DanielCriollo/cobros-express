// Piezas visuales de la app: íconos, encabezado, tarjetas, barras de avance e insignias.
import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { colores, sombra } from './estilos';

export type NombreIcono = ComponentProps<typeof Ionicons>['name'];

export function Icono({ nombre, tam = 20, color = colores.texto }: { nombre: NombreIcono; tam?: number; color?: string }) {
  return <Ionicons name={nombre} size={tam} color={color} />;
}

/** Barra superior azul oscuro con título y acciones. */
export function Cabecera({ titulo, subtitulo, izquierda, derecha, children }: {
  titulo: string; subtitulo?: string; izquierda?: ReactNode; derecha?: ReactNode; children?: ReactNode;
}) {
  return (
    <View style={{ backgroundColor: colores.marino, paddingTop: 44, paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {izquierda}
        <View style={{ flex: 1 }}>
          <Text style={{ color: 'white', fontSize: 20, fontWeight: '700' }} numberOfLines={1}>{titulo}</Text>
          {!!subtitulo && <Text style={{ color: '#cbd5e1', fontSize: 13, marginTop: 2 }} numberOfLines={1}>{subtitulo}</Text>}
        </View>
        {derecha}
      </View>
      {children}
    </View>
  );
}

export function BotonIcono({ nombre, onPress, color = 'white' }: { nombre: NombreIcono; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' }}>
      <Icono nombre={nombre} color={color} />
    </Pressable>
  );
}

export function Tarjeta({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: 'white', borderRadius: 16, padding: 16, gap: 6 }, sombra, style]}>{children}</View>;
}

export function Barra({ valor, color = colores.azul, alto = 8 }: { valor: number; color?: string; alto?: number }) {
  return (
    <View style={{ height: alto, borderRadius: alto, backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
      <View style={{ height: alto, borderRadius: alto, width: `${Math.max(0, Math.min(100, valor))}%`, backgroundColor: color }} />
    </View>
  );
}

const TONOS = {
  verde: [colores.verdeClaro, colores.verde], azul: [colores.azulClaro, colores.azul], rojo: [colores.rojoClaro, colores.rojo],
  ambar: [colores.ambarClaro, colores.ambar], gris: ['#f1f5f9', colores.suave], violeta: [colores.violetaClaro, colores.violeta],
} as const;
export type Tono = keyof typeof TONOS;

export function Insignia({ texto, tono = 'gris' }: { texto: string; tono?: Tono }) {
  const [fondo, color] = TONOS[tono];
  return (
    <View style={{ backgroundColor: fondo, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{texto}</Text>
    </View>
  );
}

export const TONO_ESTADO: Record<string, Tono> = {
  pendiente: 'gris', en_camino: 'violeta', cobrado: 'verde', abono: 'azul', no_pago: 'rojo', promesa: 'ambar', cancelada: 'gris',
};
export const COLOR_ESTADO: Record<string, string> = {
  pendiente: colores.bordeFuerte, en_camino: colores.violeta, cobrado: colores.verde, abono: colores.azul, no_pago: colores.rojo,
  promesa: '#d97706', cancelada: colores.tenue,
};

export const porcentaje = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function saludo() {
  const h = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }));
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export function fechaHoy() {
  const t = new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
