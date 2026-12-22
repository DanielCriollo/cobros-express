import { ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, TextStyle, View } from 'react-native';
import { colores, e } from '../estilos';
import { Icono, NombreIcono } from '../ui';

export function Login({ onEntrar }: { onEntrar: (empresa: string, email: string, clave: string) => Promise<string | null> }) {
  // Datos de prueba ya escritos mientras estamos en piloto: solo hay que tocar Entrar
  const [empresa, setEmpresa] = useState('demo');
  const [email, setEmail] = useState('cobrador1@demo.co');
  const [clave, setClave] = useState('demo1234');
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar() {
    if (!empresa.trim() || !email.trim() || !clave) return setError('Completa empresa, correo y clave');
    setEnviando(true);
    setError((await onEntrar(empresa.trim().toLowerCase(), email.trim(), clave)) ?? '');
    setEnviando(false);
  }


  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.marino }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingTop: 80, paddingHorizontal: 24, paddingBottom: 36, gap: 10 }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: colores.azul, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '800', fontSize: 20 }}>CE</Text>
          </View>
          <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', marginTop: 8 }}>Cobros Express</Text>
          <Text style={{ color: '#cbd5e1', fontSize: 15 }}>Tu ruta de cobro, recibos y caja del día en un solo lugar.</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colores.fondo, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 }}>
          <Text style={{ color: colores.texto, fontSize: 20, fontWeight: '700' }}>Inicia sesión</Text>
          <Campo icono="business-outline">
            <TextInput style={input} value={empresa} onChangeText={setEmpresa} placeholder="Código de la empresa" placeholderTextColor="#94a3b8" autoCapitalize="none" />
          </Campo>
          <Campo icono="mail-outline">
            <TextInput style={input} value={email} onChangeText={setEmail} placeholder="Correo" placeholderTextColor="#94a3b8" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          </Campo>
          <Campo icono="lock-closed-outline">
            <TextInput style={input} value={clave} onChangeText={setClave} placeholder="Clave" placeholderTextColor="#94a3b8" secureTextEntry={!verClave} onSubmitEditing={entrar} />
            <Pressable onPress={() => setVerClave(!verClave)} hitSlop={8}><Icono nombre={verClave ? 'eye-off-outline' : 'eye-outline'} color={colores.tenue} /></Pressable>
          </Campo>
          {!!error && <Text style={e.error}>{error}</Text>}
          <Pressable style={[e.boton, enviando && { opacity: 0.7 }]} onPress={entrar} disabled={enviando}>
            <Text style={e.botonTexto}>{enviando ? 'Entrando…' : 'Entrar'}</Text>
          </Pressable>
          <Text style={{ color: colores.tenue, textAlign: 'center', fontSize: 12, marginTop: 8 }}>
            ¿Olvidaste tu clave? Pídele a la oficina que te la restablezca.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Fuera del componente: si se definiera adentro, cada tecla recrearía el campo y se perdería el foco
function Campo({ icono, children }: { icono: NombreIcono; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderWidth: 1, borderColor: colores.bordeFuerte, borderRadius: 12, paddingHorizontal: 12 }}>
      <Icono nombre={icono} color={colores.tenue} />
      {children}
    </View>
  );
}
// outlineStyle quita el recuadro negro de foco que el navegador dibuja encima del campo
const input = { flex: 1, paddingVertical: 14, paddingHorizontal: 10, fontSize: 16, color: colores.texto, outlineStyle: 'none' } as unknown as TextStyle;
