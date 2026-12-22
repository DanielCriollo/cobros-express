"use client";

// Marco común del panel: inicio de sesión, menú lateral, barra superior y acceso a la API con el token.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { Avatar, Icono, mayus } from "./ui";

export { pesos, ESTADOS } from "./ui";

type Api = <T>(ruta: string, init?: RequestInit) => Promise<T>;
interface Empresa { nombre: string; nit: string | null }
const Contexto = createContext<{ api: Api; nombre: string; empresa: Empresa | null } | null>(null);

export function useApi() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useApi fuera de <Panel>");
  return c;
}

const MENU: Array<{ grupo: string; items: Array<{ href: string; texto: string; icono: string }> }> = [
  {
    grupo: "Operación",
    items: [
      { href: "/", texto: "Tablero", icono: "tablero" },
      { href: "/cobros", texto: "Cobros del día", icono: "ruta" },
      { href: "/mapa", texto: "Mapa en vivo", icono: "mapa" },
      { href: "/cierre", texto: "Cierre de caja", icono: "caja" },
    ],
  },
  {
    grupo: "Cartera",
    items: [
      { href: "/cartera", texto: "Cuentas por cobrar", icono: "cartera" },
      { href: "/recibos", texto: "Recibos", icono: "recibo" },
    ],
  },
  { grupo: "Equipo", items: [{ href: "/cobradores", texto: "Cobradores", icono: "equipo" }] },
];

export function Panel({ children }: { children: ReactNode }) {
  const [listo, setListo] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [error, setError] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const ruta = usePathname();

  useEffect(() => {
    setToken(localStorage.getItem("token"));
    setNombre(localStorage.getItem("nombre") ?? "");
    setListo(true);
  }, []);

  const salir = useCallback(() => {
    // Solo las llaves del panel: la app del cobrador comparte el dominio y guarda ahí su cola sin enviar
    localStorage.removeItem("token");
    localStorage.removeItem("nombre");
    setToken(null);
  }, []);

  const api = useCallback<Api>(async (r, init = {}) => {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    if (init.body) headers["content-type"] = "application/json";
    const res = await fetch(`/api${r}`, { ...init, headers });
    if (res.status === 401) {
      salir();
      throw new Error("La sesión expiró");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(Array.isArray(json.message) ? json.message.join(", ") : json.message ?? `Error ${res.status}`);
    return json;
  }, [token, salir]);

  useEffect(() => {
    if (token) api<{ empresa: Empresa }>("/yo").then((y) => setEmpresa(y.empresa)).catch(() => {});
  }, [token, api]);

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setEntrando(true);
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ empresa: f.get("empresa"), email: f.get("email"), clave: f.get("clave") }),
      });
      if (!r.ok) return setError("Empresa, correo o clave incorrectos");
      const { token, usuario } = await r.json();
      if (usuario.rol === "cobrador") return setError("Los cobradores entran por la app móvil.");
      localStorage.setItem("token", token);
      localStorage.setItem("nombre", usuario.nombre);
      setNombre(usuario.nombre);
      setToken(token);
    } catch {
      setError("No hay conexión con el servidor");
    } finally {
      setEntrando(false);
    }
  }

  if (!listo) return null;
  if (!token) {
    const campo = "mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";
    return (
      <main className="grid min-h-screen flex-1 lg:grid-cols-2">
        <div className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
          <Marca />
          <div>
            <h2 className="text-3xl font-semibold leading-tight">Tu cartera en la calle,<br />bajo control desde la oficina.</h2>
            <p className="mt-4 max-w-md text-slate-300">
              Rutas del día, recaudo en tiempo real, recibos con evidencia y cierre de caja por cobrador.
            </p>
          </div>
          <p className="text-sm text-slate-400">© {new Date().getFullYear()} Cobros Express</p>
        </div>
        <div className="flex items-center justify-center bg-white p-6">
          <form onSubmit={entrar} className="w-full max-w-sm space-y-5">
            <div className="lg:hidden"><Marca oscuro /></div>
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Inicia sesión</h1>
              <p className="mt-1 text-sm text-slate-600">Panel de oficina para administradores y supervisores.</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">Empresa
              <input name="empresa" defaultValue="demo" required autoComplete="organization" placeholder="Código de tu empresa" className={campo} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Correo
              <input name="email" type="email" defaultValue="admin@demo.co" required autoComplete="username" placeholder="nombre@empresa.co" className={campo} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Clave
              <input name="clave" type="password" defaultValue="demo1234" required autoComplete="current-password" className={campo} />
            </label>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button disabled={entrando} className="h-11 w-full rounded-lg bg-blue-600 font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {entrando ? "Entrando…" : "Entrar"}
            </button>
            <p className="text-center text-sm text-slate-600">
              ¿Eres cobrador? <a className="font-medium text-blue-700 hover:underline" href="/app/">Abre la app</a>
            </p>
          </form>
        </div>
      </main>
    );
  }

  const menu = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {MENU.map((g) => (
        <div key={g.grupo}>
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{g.grupo}</p>
          <ul className="space-y-0.5">
            {g.items.map((m) => {
              const activo = m.href === "/" ? ruta === "/" : ruta.startsWith(m.href);
              return (
                <li key={m.href}>
                  <Link href={m.href} onClick={() => setMenuMovil(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${activo ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
                    <Icono nombre={m.icono} className={`h-5 w-5 ${activo ? "text-blue-400" : "text-slate-400"}`} />
                    {m.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <Contexto.Provider value={{ api, nombre, empresa }}>
      <div className="flex min-h-screen flex-1">
        {/* Menú lateral */}
        <aside className={`fixed inset-y-0 left-0 z-[1100] flex w-64 flex-col bg-slate-900 transition-transform lg:translate-x-0 ${menuMovil ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-16 items-center px-6"><Marca /></div>
          {menu}
          <div className="border-t border-white/10 p-4">
            <div className="flex items-center gap-3">
              <Avatar nombre={nombre || "?"} className="h-9 w-9 bg-slate-700 text-xs text-white" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{nombre}</p>
                <p className="truncate text-xs text-slate-400">{empresa?.nombre ?? ""}</p>
              </div>
              <button onClick={salir} title="Cerrar sesión" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
                <Icono nombre="salir" />
              </button>
            </div>
          </div>
        </aside>
        {menuMovil && <div className="fixed inset-0 z-[1050] bg-slate-900/40 lg:hidden" onClick={() => setMenuMovil(false)} />}

        <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
          <header className="sticky top-0 z-[900] flex h-16 items-center gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-8">
            <button className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMenuMovil(true)} aria-label="Menú">
              <Icono nombre="menu" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{empresa?.nombre ?? "Cobros Express"}</p>
              {empresa?.nit && <p className="text-xs text-slate-500">NIT {empresa.nit}</p>}
            </div>
            <div className="ml-auto flex items-center gap-2 text-sm text-slate-600">
              <Icono nombre="calendario" className="h-4 w-4" />
              <span>
                {mayus(new Date().toLocaleDateString("es-CO", { timeZone: "America/Bogota", weekday: "long", day: "numeric", month: "long", year: "numeric" }))}
              </span>
            </div>
          </header>
          <div className="flex flex-1 flex-col">{children}</div>
        </div>
      </div>
    </Contexto.Provider>
  );
}

function Marca({ oscuro }: { oscuro?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-bold text-white">CE</span>
      <span className={`text-base font-semibold ${oscuro ? "text-slate-900" : "text-white"}`}>Cobros Express</span>
    </div>
  );
}

/** Contenedor estándar de cada página del panel. */
export function Pagina({ children, ancho = "max-w-7xl" }: { children: ReactNode; ancho?: string }) {
  return <main className={`mx-auto w-full ${ancho} flex-1 space-y-6 p-4 text-slate-900 sm:p-8`}>{children}</main>;
}
