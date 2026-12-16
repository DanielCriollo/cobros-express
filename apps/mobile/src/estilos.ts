import { StyleSheet } from 'react-native';

export const colores = {
  fondo: '#f8fafc', texto: '#0f172a', suave: '#475569', borde: '#cbd5e1', azul: '#2563eb',
  rojo: '#dc2626', verde: '#15803d', ambar: '#b45309',
};

export const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  centro: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colores.fondo },
  encabezado: { padding: 16, paddingTop: 44, gap: 2 },
  titulo: { fontSize: 22, fontWeight: '600', color: colores.texto },
  subtitulo: { fontSize: 16, fontWeight: '600', color: colores.texto, marginTop: 8 },
  texto: { color: colores.texto },
  suave: { color: colores.suave },
  input: {
    backgroundColor: 'white', borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: 12,
    color: colores.texto, fontSize: 16,
  },
  boton: { backgroundColor: colores.azul, borderRadius: 8, padding: 14, alignItems: 'center' },
  botonTexto: { color: 'white', fontWeight: '600', fontSize: 16 },
  botonSec: {
    borderWidth: 1, borderColor: colores.borde, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10,
    alignItems: 'center', backgroundColor: 'white',
  },
  tarjeta: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 10, gap: 2 },
  error: { color: colores.rojo, textAlign: 'center', margin: 8 },
  fila: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: colores.borde, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'white' },
  chipActivo: { borderColor: colores.azul, backgroundColor: '#dbeafe' },
});
