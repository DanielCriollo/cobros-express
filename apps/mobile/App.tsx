// App del cobrador: inicio con el resumen del día, ruta, caja y perfil en un menú inferior.
// Registra visitas y pagos sin señal (cola local), genera el recibo para WhatsApp y comparte la ubicación en la jornada.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { almacen, Sesion } from './src/almacen';
import { ErrorApi, llamar, Tarea, VisitaDto, Yo } from './src/api';
import { encolar, sincronizar } from './src/cola';
import { enviarPosiciones, iniciarJornada, jornadaActiva, reanudarSiHaceFalta, terminarJornada } from './src/gps';
import { colores, e } from './src/estilos';
import { Caja } from './src/pantallas/Caja';
import { DiaAgenda, Inicio } from './src/pantallas/Inicio';
import { Login } from './src/pantallas/Login';
import { MapaRuta } from './src/pantallas/MapaRuta';
import { Perfil } from './src/pantallas/Perfil';
import { Recibo } from './src/pantallas/Recibo';
import { Ruta } from './src/pantallas/Ruta';
import { DatosRecibo, Visita } from './src/pantallas/Visita';
import { Icono, NombreIcono } from './src/ui';

type Pestana = 'inicio' | 'ruta' | 'mapa' | 'caja' | 'perfil';
type Vista = { tipo: 'pestanas' } | { tipo: 'visita'; tarea: Tarea } | { tipo: 'recibo'; recibo: DatosRecibo };
const PESTANAS: Array<[Pestana, string, NombreIcono, NombreIcono]> = [
  ['inicio', 'Inicio', 'home', 'home-outline'],
  ['ruta', 'Ruta', 'list', 'list-outline'],
  ['mapa', 'Mapa', 'map', 'map-outline'],
  ['caja', 'Mi caja', 'wallet', 'wallet-outline'],
  ['perfil', 'Perfil', 'person', 'person-outline'],
];

export default function App() {
  const [listo, setListo] = useState(false);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [yo, setYo] = useState<Yo | null>(null);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [vista, setVista] = useState<Vista>({ tipo: 'pestanas' });
  const [pestana, setPestana] = useState<Pestana>('inicio');
  const [agenda, setAgenda] = useState<DiaAgenda[]>([]);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [pendientes, setPendientes] = useState(0);
  const [conErrores, setConErrores] = useState(0);
  const [jornada, setJornada] = useState(false);

  const contarCola = useCallback(async () => {
    const cola = await almacen.cola();
    setPendientes(cola.length);
    setConErrores(cola.filter((p) => p.error).length);
  }, []);

  /** Sube lo pendiente y luego trae la ruta del servidor. Sin señal, sigue con lo guardado. */
  const refrescar = useCallback(async (s: Sesion) => {
    setCargando(true);
    try {
      await sincronizar(s.token);
      const [nuevoYo, nuevas] = await Promise.all([
        llamar<Yo>('/yo', s.token),
        llamar<Tarea[]>('/tareas/hoy', s.token),
      ]);
      // Lo que aún está en la cola se refleja encima de lo que dice el servidor
      const cola = await almacen.cola();
      const locales = new Set(cola.map((p) => p.visita.tarea_id));
      const viejas = new Map((await almacen.tareas()).map((t) => [t.id, t]));
      const combinadas = nuevas.map((t) => (locales.has(t.id) && viejas.get(t.id)) || t);
      setYo(nuevoYo);
      setTareas(combinadas);
      llamar<DiaAgenda[]>('/tareas/agenda', s.token).then(setAgenda).catch(() => {});
      await almacen.guardarYo(nuevoYo);
      await almacen.guardarTareas(combinadas);
      setAviso('');
    } catch (err) {
      if (err instanceof ErrorApi && err.status === 401) {
        await almacen.cerrarSesion();
        setSesion(null);
      } else if (err instanceof ErrorApi) {
        // El servidor respondió, pero con error: no es falta de señal
        setAviso(`El servidor respondió con un error (${err.status}). Se reintentará; mientras tanto se usan los datos guardados.`);
      } else {
        setAviso('Sin conexión: trabajando con los datos guardados');
      }
    } finally {
      await contarCola();
      setCargando(false);
    }
  }, [contarCola]);

  // Al abrir: recuperar sesión y datos guardados en el teléfono
  useEffect(() => {
    (async () => {
      const s = await almacen.sesion();
      if (s) {
        setSesion(s);
        setYo(await almacen.yo());
        setTareas(await almacen.tareas());
        setJornada(await jornadaActiva());
        reanudarSiHaceFalta().catch(() => {});
        refrescar(s);
      }
      setListo(true);
    })();
  }, [refrescar]);

  // Al volver a la app, intentar sincronizar
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active' && sesion) {
        sincronizar(sesion.token).then(contarCola).catch(() => {});
        enviarPosiciones().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [sesion, contarCola]);

  async function entrar(empresa: string, email: string, clave: string): Promise<string | null> {
    try {
      const r = await llamar<{ token: string; usuario: { nombre: string } }>('/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({ empresa, email, clave }),
      });
      const s = { token: r.token, nombre: r.usuario.nombre };
      await almacen.guardarSesion(s);
      setSesion(s);
      await refrescar(s);
      return null;
    } catch (err) {
      return err instanceof ErrorApi ? err.message : 'Sin conexión con el servidor';
    }
  }

  async function cambiarJornada() {
    if (jornada) {
      await terminarJornada();
      setJornada(false);
      if (sesion) await sincronizar(sesion.token).catch(() => 0);
      await contarCola();
      setVista({ tipo: 'pestanas' });
      setPestana('caja');
    } else {
      const motivo = await iniciarJornada();
      if (motivo) setAviso(motivo);
      else { setJornada(true); setAviso(''); }
    }
  }

  async function salir() {
    if (jornada) await terminarJornada();
    setJornada(false);
    await almacen.cerrarSesion();
    setSesion(null);
    setYo(null);
    setTareas([]);
    setVista({ tipo: 'pestanas' });
    setPestana('inicio');
  }

  async function guardarVisita(visita: VisitaDto, foto: string | null, recibo: DatosRecibo | null) {
    await encolar(visita, foto);
    // Actualización inmediata en pantalla, sin esperar al servidor
    const pagado = visita.pago?.valor ?? 0;
    const estado = visita.pago
      ? (pagado >= (tareas.find((t) => t.id === visita.tarea_id)?.valor_esperado ?? 0) ? 'cobrado' : 'abono')
      : visita.promesa_fecha ? 'promesa' : 'no_pago';
    const nuevas = tareas.map((t) => (t.id === visita.tarea_id
      ? { ...t, estado, recaudado: t.recaudado + pagado, saldo: t.saldo - pagado }
      : t));
    setTareas(nuevas);
    await almacen.guardarTareas(nuevas);
    await contarCola();
    setVista(recibo ? { tipo: 'recibo', recibo } : { tipo: 'pestanas' });
    if (sesion) sincronizar(sesion.token).then(contarCola).catch(() => {});
  }

  const abrir = (t: Tarea) => yo && setVista({ tipo: 'visita', tarea: t });
  let pantalla;
  if (!listo) pantalla = <View style={e.centro}><ActivityIndicator color={colores.azul} /></View>;
  else if (!sesion) pantalla = <Login onEntrar={entrar} />;
  else if (vista.tipo === 'visita' && yo) {
    pantalla = <Visita tarea={vista.tarea} yo={yo} onCancelar={() => setVista({ tipo: 'pestanas' })} onGuardar={guardarVisita} />;
  } else if (vista.tipo === 'recibo') {
    pantalla = <Recibo recibo={vista.recibo} onListo={() => setVista({ tipo: 'pestanas' })} />;
  } else {
    let contenido;
    if (pestana === 'ruta') {
      contenido = <Ruta tareas={tareas} cargando={cargando} onRefrescar={() => refrescar(sesion)} onAbrir={abrir} />;
    } else if (pestana === 'mapa') {
      contenido = <MapaRuta tareas={tareas} onAbrir={abrir} />;
    } else if (pestana === 'caja') {
      contenido = <Caja token={sesion.token} pendientes={pendientes} />;
    } else if (pestana === 'perfil') {
      contenido = (
        <Perfil nombre={sesion.nombre} yo={yo} pendientes={pendientes} conErrores={conErrores} jornada={jornada}
          onSincronizar={() => refrescar(sesion)} onSalir={salir} />
      );
    } else {
      contenido = (
        <Inicio nombre={sesion.nombre} empresa={yo?.empresa.nombre ?? ''} tareas={tareas} agenda={agenda} pendientes={pendientes}
          conErrores={conErrores} cargando={cargando} aviso={aviso} jornada={jornada} onJornada={cambiarJornada}
          onRefrescar={() => refrescar(sesion)} onAbrir={abrir} onIrRuta={() => setPestana('ruta')} />
      );
    }
    const porVisitar = tareas.filter((t) => t.estado === 'pendiente' || t.estado === 'en_camino').length;
    pantalla = (
      <View style={{ flex: 1, backgroundColor: colores.fondo }}>
        <View style={{ flex: 1 }}>{contenido}</View>
        <View style={{ flexDirection: 'row', backgroundColor: 'white', borderTopWidth: 1, borderColor: colores.borde, paddingBottom: 8, paddingTop: 6 }}>
          {PESTANAS.map(([k, texto, lleno, vacio]) => {
            const activa = pestana === k;
            const globo = k === 'ruta' ? porVisitar : k === 'perfil' ? pendientes : 0;
            return (
              <Pressable key={k} onPress={() => setPestana(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 4, gap: 2 }}>
                <View>
                  <Icono nombre={activa ? lleno : vacio} tam={24} color={activa ? colores.azul : colores.tenue} />
                  {globo > 0 && (
                    <View style={{ position: 'absolute', top: -4, right: -12, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: k === 'perfil' ? colores.ambar : colores.azul, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: 'white', fontSize: 10, fontWeight: '800' }}>{globo}</Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 11, fontWeight: activa ? '700' : '500', color: activa ? colores.azul : colores.suave }}>{texto}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <>
      {pantalla}
      <StatusBar style="light" />
    </>
  );
}
