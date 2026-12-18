"use client";

import { useEffect, useMemo, useState } from "react";
import { COLOR_ESTADO, ESTADOS, Panel, pesos, useApi } from "@/lib/panel";

interface Tarea {
  id: string;
  estado: string;
  prioridad: number;
  valor_esperado: number | null;
  cobrador: string | null;
  cliente: string;
  direccion: string;
  barrio: string | null;
  producto: string | null;
  recaudado: number;
}

export default function Inicio() {
  return <Panel><CobrosDeHoy /></Panel>;
}

function CobrosDeHoy() {
  const { api } = useApi();
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const cargar = () => api<Tarea[]>("/tareas/hoy").then(setTareas).catch((e) => setError(e.message));
    cargar();
    const t = setInterval(cargar, 30_000);
    return () => clearInterval(t);
  }, [api]);

  const porCobrador = useMemo(() => {
    const grupos = new Map<string, Tarea[]>();
    for (const t of tareas ?? []) {
      const k = t.cobrador ?? "Sin asignar";
      grupos.set(k, [...(grupos.get(k) ?? []), t]);
    }
    return [...grupos.entries()];
  }, [tareas]);

  const total = (tareas ?? []).reduce((s, t) => s + (t.valor_esperado ?? 0), 0);
  const recaudado = (tareas ?? []).reduce((s, t) => s + (t.recaudado ?? 0), 0);
  const visitadas = (tareas ?? []).filter((t) => t.estado !== "pendiente" && t.estado !== "en_camino").length;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-6 text-slate-900">
      <div>
        <h1 className="text-2xl font-semibold">Cobros de hoy</h1>
        <p className="text-slate-600">
          {tareas
            ? `${visitadas} de ${tareas.length} visitas · recaudado ${pesos.format(recaudado)} de ${pesos.format(total)}`
            : "Cargando…"}
        </p>
      </div>
      {error && <p className="text-red-600">{error}</p>}
      {porCobrador.map(([cobrador, lista]) => (
        <section key={cobrador} className="rounded-xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-200 px-4 py-3 font-medium">
            {cobrador} <span className="text-slate-600">· {lista.length} visitas</span>
          </h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-600">
              <tr><th className="px-4 py-2">Cliente</th><th>Dirección</th><th>Producto</th><th>Por cobrar</th><th>Recaudado</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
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
