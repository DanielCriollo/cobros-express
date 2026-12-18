// App del cobrador: ruta del día, registro de visitas y pagos (funciona sin señal) y recibo para WhatsApp.
// Pendiente: GPS en segundo plano durante la jornada y cierre de caja.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, SafeAreaView } from 'react-native';
import { almacen, Sesion } from './src/almacen';
import { ErrorApi, llamar, Tarea, VisitaDto, Yo } from './src/api';
import { encolar, sincronizar } from './src/cola';
import { enviarPosiciones, iniciarJornada, jornadaActiva, reanudarSiHaceFalta, terminarJornada } from './src/gps';
import { e } from './src/estilos';
import { Login } from './src/pantallas/Login';
import { MiDia } from './src/pantallas/MiDia';
import { Recibo } from './src/pantallas/Recibo';
import { Ruta } from './src/pantallas/Ruta';
import { DatosRecibo, Visita } from './src/pantallas/Visita';

type Vista = { tipo: 'ruta' } | { tipo: 'visita'; tarea: Tarea } | { tipo: 'recibo'; recibo: DatosRecibo } | { tipo: 'mi-dia' };

export default function App() {
  const [listo, setListo] = useState(false);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [yo, setYo] = useState<Yo | null>(null);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [vista, setVista] = useState<Vista>({ tipo: 'ruta' });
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
      await almacen.guardarYo(nuevoYo);
      await almacen.guardarTareas(combinadas);
      setAviso('');
    } catch (err) {
      if (err instanceof ErrorApi && err.status === 401) {
        await almacen.cerrarSesion();
        setSesion(null);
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
      setVista({ tipo: 'mi-dia' });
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
    setVista(recibo ? { tipo: 'recibo', recibo } : { tipo: 'ruta' });
    if (sesion) sincronizar(sesion.token).then(contarCola).catch(() => {});
  }

  let pantalla;
  if (!listo) pantalla = <SafeAreaView style={e.centro}><ActivityIndicator /></SafeAreaView>;
  else if (!sesion) pantalla = <Login onEntrar={entrar} />;
  else if (vista.tipo === 'visita' && yo) {
    pantalla = <Visita tarea={vista.tarea} yo={yo} onCancelar={() => setVista({ tipo: 'ruta' })} onGuardar={guardarVisita} />;
  } else if (vista.tipo === 'mi-dia') {
    pantalla = <MiDia token={sesion.token} pendientes={pendientes} onVolver={() => setVista({ tipo: 'ruta' })} />;
  } else if (vista.tipo === 'recibo') {
    pantalla = <Recibo recibo={vista.recibo} onListo={() => setVista({ tipo: 'ruta' })} />;
  } else {
    pantalla = (
      <Ruta
        nombre={sesion.nombre}
        tareas={tareas}
        pendientes={pendientes}
        conErrores={conErrores}
        cargando={cargando}
        aviso={aviso}
        onRefrescar={() => refrescar(sesion)}
        onAbrir={(t) => yo && setVista({ tipo: 'visita', tarea: t })}
        onSalir={salir}
        jornada={jornada}
        onJornada={cambiarJornada}
      />
    );
  }

  return (
    <>
      {pantalla}
      <StatusBar style="dark" />
    </>
  );
}
