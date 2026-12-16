import { useState } from 'react';
import { Pressable, SafeAreaView, Text, TextInput } from 'react-native';
import { e } from '../estilos';

export function Login({ onEntrar }: { onEntrar: (empresa: string, email: string, clave: string) => Promise<string | null> }) {
  const [empresa, setEmpresa] = useState('demo');
  const [email, setEmail] = useState('cobrador1@demo.co');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar() {
    setEnviando(true);
    setError((await onEntrar(empresa.trim(), email.trim(), clave)) ?? '');
    setEnviando(false);
  }

  return (
    <SafeAreaView style={e.centro}>
      <Text style={e.titulo}>Cobros Express</Text>
      <TextInput style={e.input} value={empresa} onChangeText={setEmpresa} placeholder="Empresa" placeholderTextColor="#64748b" autoCapitalize="none" />
      <TextInput style={e.input} value={email} onChangeText={setEmail} placeholder="Correo" placeholderTextColor="#64748b" autoCapitalize="none" keyboardType="email-address" />
      <TextInput style={e.input} value={clave} onChangeText={setClave} placeholder="Clave" placeholderTextColor="#64748b" secureTextEntry />
      {!!error && <Text style={e.error}>{error}</Text>}
      <Pressable style={e.boton} onPress={entrar} disabled={enviando}>
        <Text style={e.botonTexto}>{enviando ? 'Entrando…' : 'Entrar'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}
