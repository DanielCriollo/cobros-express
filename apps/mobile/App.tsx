// App del cobrador (esqueleto): inicio de sesión y ruta del día.
// Siguientes pasos: base local offline (WatermelonDB), registro de visita y pago con evidencia,
// recibo en imagen para compartir por WhatsApp y GPS en segundo plano durante la jornada.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View,
} from 'react-native';

const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';

interface Tarea {
  id: string;
  cliente: string;
  direccion: string;
  barrio: string | null;
  producto: string | null;
  valor_esperado: number | null;
  prioridad: number;
  estado: string;
  lat: number | null;
  lon: number | null;
}

const pesos = (v: number | null) => (v == null ? '—' : `$${v.toLocaleString('es-CO')}`);

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [empresa, setEmpresa] = useState('demo');
  const [email, setEmail] = useState('cobrador1@demo.co');
  const [clave, setClave] = useState('');

  const cargar = useCallback(async (t: string) => {
    setCargando(true);
    try {
      const r = await fetch(`${API}/tareas/hoy`, { headers: { authorization: `Bearer ${t}` } });
      setTareas(await r.json());
    } catch {
      setError('Sin conexión con el servidor');
    } finally {
      setCargando(false);
    }
  }, []);

  async function entrar() {
    setError('');
    try {
      const r = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ empresa, email, clave }),
      });
      if (!r.ok) return setError('Empresa, correo o clave incorrectos');
      const { token: t, usuario } = await r.json();
      setToken(t);
      setNombre(usuario.nombre);
      cargar(t);
    } catch {
      setError('Sin conexión con el servidor');
    }
  }

  function navegar(t: Tarea) {
    const destino = t.lat != null ? `${t.lat},${t.lon}` : encodeURIComponent(`${t.direccion}, Bogotá`);
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destino}`);
  }

  if (!token) {
    return (
      <SafeAreaView style={s.centro}>
        <Text style={s.titulo}>Cobros Express</Text>
        <TextInput style={s.input} value={empresa} onChangeText={setEmpresa} placeholder="Empresa" autoCapitalize="none" />
        <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="Correo" autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={s.input} value={clave} onChangeText={setClave} placeholder="Clave" secureTextEntry />
        {!!error && <Text style={s.error}>{error}</Text>}
        <Pressable style={s.boton} onPress={entrar}><Text style={s.botonTexto}>Entrar</Text></Pressable>
        <StatusBar style="auto" />
      </SafeAreaView>
    );
  }

  const total = tareas.reduce((acc, t) => acc + (t.valor_esperado ?? 0), 0);
  return (
    <SafeAreaView style={s.pantalla}>
      <View style={s.encabezado}>
        <Text style={s.titulo}>Mi ruta de hoy</Text>
        <Text style={s.sub}>{nombre} · {tareas.length} visitas · {pesos(total)}</Text>
      </View>
      {cargando && !tareas.length ? <ActivityIndicator style={{ marginTop: 40 }} /> : (
        <FlatList
          data={tareas}
          keyExtractor={(t) => t.id}
          refreshControl={<RefreshControl refreshing={cargando} onRefresh={() => cargar(token)} />}
          renderItem={({ item, index }) => (
            <View style={s.tarjeta}>
              <Text style={s.cliente}>{index + 1}. {item.cliente}{item.prioridad > 0 ? '  · en mora' : ''}</Text>
              <Text style={s.sub}>{item.direccion}, {item.barrio}</Text>
              <Text style={s.sub}>{item.producto} · por cobrar {pesos(item.valor_esperado)}</Text>
              <Pressable style={s.botonSec} onPress={() => navegar(item)}><Text>Cómo llegar</Text></Pressable>
            </View>
          )}
        />
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#f8fafc' },
  pantalla: { flex: 1, backgroundColor: '#f8fafc' },
  encabezado: { padding: 16, paddingTop: 40 },
  titulo: { fontSize: 22, fontWeight: '600' },
  sub: { color: '#64748b', marginTop: 2 },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12 },
  boton: { backgroundColor: '#2563eb', borderRadius: 8, padding: 14, alignItems: 'center' },
  botonTexto: { color: 'white', fontWeight: '600' },
  botonSec: {
    marginTop: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  tarjeta: { backgroundColor: 'white', marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 10 },
  cliente: { fontWeight: '600', fontSize: 16 },
  error: { color: '#dc2626', textAlign: 'center', margin: 8 },
});
