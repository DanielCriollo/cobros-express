"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

interface Tarea {
  id: string;
  tipo: string;
  estado: string;
  prioridad: number;
  valor_esperado: number | null;
  cobrador_id: string | null;
  cobrador: string | null;
  cliente: string;
  telefono: string | null;
  direccion: string;
  barrio: string | null;
  cuenta: string | null;
  producto: string | null;
  recaudado: number;
  saldo: number;
}

const ESTADOS: Record<string, string> = {
  pendiente: "Pendiente", en_camino: "En camino", cobrado: "Cobrado", abono: "Abono",
  no_pago: "No pagó", promesa: "Promesa", cancelada: "Cancelada",
};
const COLOR_ESTADO: Record<string, string> = {
  cobrado: "bg-green-100 text-green-800", abono: "bg-blue-100 text-blue-800",
  no_pago: "bg-red-100 text-red-800", promesa: "bg-amber-100 text-amber-800",
};

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export default function Inicio() {
  const [token, setToken] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setToken(localStorage.getItem("token"));
    setNombre(localStorage.getItem("nombre") ?? "");
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch("/api/tareas/hoy", { headers: { authorization: `Bearer ${token}` } })
      .then(async (r) => {
        if (r.status === 401) return salir();
        setTareas(await r.json());
      })
      .catch(() => setError("No se pudo conectar con la API"));
  }, [token]);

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
    localStorage.setItem("token", token);
    localStorage.setItem("nombre", usuario.nombre);
    setNombre(usuario.nombre);
    setToken(token);
  }

  function salir() {
    localStorage.clear();
    setToken(null);
    setTareas(null);
  }

  const porCobrador = useMemo(() => {
    const grupos = new Map<string, Tarea[]>();
    for (const t of tareas ?? []) {
      const k = t.cobrador ?? "Sin asignar";
      grupos.set(k, [...(grupos.get(k) ?? []), t]);
    }
    return [...grupos.entries()];
  }, [tareas]);

  if (!token) {
    return (
      <main className="flex flex-1 items-center justify-center bg-slate-50 p-6">
        <form onSubmit={entrar} className="w-full max-w-sm space-y-4 rounded-xl bg-white p-8 shadow">
          <h1 className="text-xl font-semibold text-slate-900">Cobros Express</h1>
          <input name="empresa" defaultValue="demo" placeholder="Empresa" className="w-full rounded border border-slate-300 p-2 text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none" />
          <input name="email" type="email" defaultValue="admin@demo.co" placeholder="Correo" className="w-full rounded border border-slate-300 p-2 text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none" />
          <input name="clave" type="password" placeholder="Clave" className="w-full rounded border border-slate-300 p-2 text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none" />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="w-full rounded bg-blue-600 p-2 font-medium text-white hover:bg-blue-700">Entrar</button>
        </form>
      </main>
    );
  }

  const total = (tareas ?? []).reduce((s, t) => s + (t.valor_esperado ?? 0), 0);
  const recaudado = (tareas ?? []).reduce((s, t) => s + (t.recaudado ?? 0), 0);
  const visitadas = (tareas ?? []).filter((t) => t.estado !== "pendiente" && t.estado !== "en_camino").length;
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-6 text-slate-900">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Cobros de hoy</h1>
          <p className="text-slate-600">
            {tareas
              ? `${visitadas} de ${tareas.length} visitas · recaudado ${pesos.format(recaudado)} de ${pesos.format(total)}`
              : "Cargando…"}
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span>{nombre}</span>
          <button onClick={salir} className="rounded border border-slate-300 px-3 py-1 text-slate-800">Salir</button>
        </div>
      </header>
      {error && <p className="text-red-600">{error}</p>}
      {porCobrador.map(([cobrador, lista]) => (
        <section key={cobrador} className="rounded-xl border bg-white">
          <h2 className="border-b px-4 py-3 font-medium">
            {cobrador} <span className="text-slate-600">· {lista.length} visitas</span>
          </h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-600">
              <tr><th className="px-4 py-2">Cliente</th><th>Dirección</th><th>Producto</th><th>Por cobrar</th><th>Recaudado</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="px-4 py-2">
                    {t.cliente}
                    {t.prioridad > 0 && <span className="ml-2 rounded bg-red-100 px-1.5 text-xs text-red-700">en mora</span>}
                  </td>
                  <td>{t.direccion}, {t.barrio}</td>
                  <td>{t.producto}</td>
                  <td>{t.valor_esperado ? pesos.format(t.valor_esperado) : "—"}</td>
                  <td>{t.recaudado ? pesos.format(t.recaudado) : "—"}</td>
                  <td>
                    <span className={`rounded px-2 py-0.5 text-xs ${COLOR_ESTADO[t.estado] ?? "bg-slate-100 text-slate-700"}`}>
                      {ESTADOS[t.estado] ?? t.estado}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
