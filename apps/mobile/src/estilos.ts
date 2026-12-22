import { Platform, StyleSheet } from 'react-native';

export const colores = {
  fondo: '#f1f5f9', texto: '#0f172a', suave: '#475569', tenue: '#94a3b8', borde: '#e2e8f0', bordeFuerte: '#cbd5e1',
  azul: '#2563eb', azulClaro: '#dbeafe', marino: '#0f172a', rojo: '#dc2626', rojoClaro: '#fee2e2', verde: '#059669',
  verdeClaro: '#d1fae5', ambar: '#b45309', ambarClaro: '#fef3c7', violeta: '#7c3aed', violetaClaro: '#ede9fe', blanco: '#ffffff',
};

/** Sombra suave igual en Android, iOS y web. */
export const sombra = Platform.select({
  web: { boxShadow: '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.04)' },
  default: { elevation: 2, shadowColor: '#0f172a', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
}) as object;

export const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  centro: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colores.fondo },
  encabezado: { padding: 16, paddingTop: 44, gap: 2 },
  titulo: { fontSize: 22, fontWeight: '700', color: colores.texto },
  subtitulo: { fontSize: 15, fontWeight: '700', color: colores.texto, marginTop: 8 },
  seccion: { fontSize: 13, fontWeight: '700', color: colores.suave, textTransform: 'uppercase', letterSpacing: 0.6 },
  texto: { color: colores.texto },
  suave: { color: colores.suave },
  input: {
    backgroundColor: 'white', borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, color: colores.texto, fontSize: 16,
  },
  boton: { backgroundColor: colores.azul, borderRadius: 12, padding: 15, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  botonTexto: { color: 'white', fontWeight: '700', fontSize: 16 },
  botonSec: {
    borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', flexDirection: 'row', gap: 6,
  },
  tarjeta: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 16, gap: 2, ...sombra },
  error: { color: colores.rojo, textAlign: 'center', margin: 8 },
  fila: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: 'white' },
  chipActivo: { borderColor: colores.azul, backgroundColor: colores.azulClaro },
});
