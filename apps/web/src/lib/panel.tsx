"use client";

// Marco común del panel: inicio de sesión, menú y acceso a la API con el token.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useState } from "react";

export const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export const ESTADOS: Record<string, string> = {
  pendiente: "Pendiente", en_camino: "En camino", cobrado: "Cobrado", abono: "Abono",
  no_pago: "No pagó", promesa: "Promesa", cancelada: "Cancelada",
};
export const COLOR_ESTADO: Record<string, string> = {
  cobrado: "bg-green-100 text-green-800", abono: "bg-blue-100 text-blue-800",
  no_pago: "bg-red-100 text-red-800", promesa: "bg-amber-100 text-amber-800",
};

type Api = <T>(ruta: string, init?: RequestInit) => Promise<T>;
const Contexto = createContext<{ api: Api; nombre: string } | null>(null);

export function useApi() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useApi fuera de <Panel>");
  return c;
}

const MENU = [
  { href: "/", texto: "Cobros de hoy" },
  { href: "/mapa", texto: "Mapa en vivo" },
  { href: "/cierre", texto: "Cierre de caja" },
];

export function Panel({ children }: { children: ReactNode }) {
  const [listo, setListo] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");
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

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ empresa: f.get("empresa"), email: f.get("email"), clave: f.get("clave") }),
    });
    if (!r.ok) return setError("Empresa, correo o clave incorrectos");
    const { token, usuario } = await r.json();
    if (usuario.rol === "cobrador") return setError("Los cobradores usan la app: cobros.forcefilters.com/app");
    localStorage.setItem("token", token);
    localStorage.setItem("nombre", usuario.nombre);
    setNombre(usuario.nombre);
    setToken(token);
  }

  if (!listo) return null;
  if (!token) {
    const campo = "w-full rounded border border-slate-300 p-2 text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none";
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <form onSubmit={entrar} className="w-full max-w-sm space-y-4 rounded-xl bg-white p-8 shadow">
          <h1 className="text-xl font-semibold text-slate-900">Cobros Express · Oficina</h1>
          <input name="empresa" defaultValue="demo" placeholder="Empresa" className={campo} />
          <input name="email" type="email" defaultValue="admin@demo.co" placeholder="Correo" className={campo} />
          <input name="clave" type="password" placeholder="Clave" className={campo} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="w-full rounded bg-blue-600 p-2 font-medium text-white hover:bg-blue-700">Entrar</button>
          <p className="text-center text-sm text-slate-600">
            ¿Eres cobrador? <a className="text-blue-700 underline" href="/app/">Abre la app</a>
          </p>
        </form>
      </main>
    );
  }

  return (
    <Contexto.Provider value={{ api, nombre }}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-6 px-6 py-3">
          <span className="font-semibold text-slate-900">Cobros Express</span>
          <nav className="flex gap-1 text-sm">
            {MENU.map((m) => (
              <Link key={m.href} href={m.href}
                className={`rounded px-3 py-1.5 ${ruta === m.href ? "bg-blue-100 text-blue-800" : "text-slate-700 hover:bg-slate-100"}`}>
                {m.texto}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-700">
            <span>{nombre}</span>
            <button onClick={salir} className="rounded border border-slate-300 px-3 py-1 text-slate-800">Salir</button>
          </div>
        </div>
      </header>
      {children}
    </Contexto.Provider>
  );
}
