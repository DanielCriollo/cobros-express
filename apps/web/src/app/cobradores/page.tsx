"use client";

import { useEffect, useMemo, useState } from "react";
import { Pagina, Panel, useApi } from "@/lib/panel";
import {
  Avatar, Buscador, Columna, Encabezado, Insignia, Paginacion, Tabla, hace, numero, pesos, pesosCortos, porcentaje,
} from "@/lib/ui";

interface Cobrador {
  id: string; nombre: string; email: string; telefono: string | null; prefijo_recibo: string | null; activo: boolean; zonas: string | null;
  cuentas: number; en_mora: number; saldo: number; recaudo_30d: number; visitas_30d: number; con_pago_30d: number; tareas_30d: number;
  diferencias_30d: number; ultima_senal: string | null; ausencia_hoy: string | null;
}

export default function Cobradores() {
  return <Panel><VistaCobradores /></Panel>;
}

function VistaCobradores() {
  const { api } = useApi();
  const [lista, setLista] = useState<Cobrador[] | null>(null);
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [error, setError] = useState("");

  useEffect(() => { api<Cobrador[]>("/cobradores").then(setLista).catch((e) => setError(e.message)); }, [api]);

  const filtrados = useMemo(() => {
    const b = buscar.trim().toLowerCase();
    return (lista ?? []).filter((c) => !b || `${c.nombre} ${c.email} ${c.zonas} ${c.prefijo_recibo}`.toLowerCase().includes(b));
  }, [lista, buscar]);
  const visibles = filtrados.slice((pagina - 1) * porPagina, pagina * porPagina);

  const columnas: Columna<Cobrador>[] = [
    {
      titulo: "Cobrador", celda: (c) => (
        <div className="flex items-center gap-3">
          <Avatar nombre={c.nombre} className="h-9 w-9 text-xs" />
          <div><p className="font-medium text-slate-900">{c.nombre}</p><p className="text-xs text-slate-500">{c.email} · {c.telefono}</p></div>
        </div>
      ),
    },
    { titulo: "Zona", celda: (c) => c.zonas ?? "—" },
    { titulo: "Recibos", celda: (c) => <span className="font-mono text-[13px]">{c.prefijo_recibo}</span> },
    { titulo: "Cartera", derecha: true, celda: (c) => <div><p className="font-medium">{pesosCortos(c.saldo)}</p><p className="text-xs text-slate-500">{c.cuentas} cuentas · {c.en_mora} en mora</p></div> },
    { titulo: "Recaudo 30 días", derecha: true, celda: (c) => <b>{pesos.format(c.recaudo_30d)}</b> },
    { titulo: "Efectividad", derecha: true, celda: (c) => <div><p className="font-medium">{porcentaje(c.con_pago_30d, c.tareas_30d)}%</p><p className="text-xs text-slate-500">{numero(c.visitas_30d)} visitas</p></div> },
    { titulo: "Diferencias en caja", derecha: true, celda: (c) => c.diferencias_30d ? <span className="font-medium text-red-700">{pesos.format(c.diferencias_30d)}</span> : <span className="text-slate-400">Sin faltantes</span> },
    {
      titulo: "Estado", celda: (c) => !c.activo ? <Insignia>Inactivo</Insignia>
        : c.ausencia_hoy ? <span title={c.ausencia_hoy}><Insignia tono="ambar">Ausente hoy</Insignia></span>
        : <div><Insignia tono="verde">Activo</Insignia><p className="mt-0.5 text-xs text-slate-500">Señal {hace(c.ultima_senal)}</p></div>,
    },
  ];

  return (
    <Pagina>
      <Encabezado titulo="Cobradores" subtitulo="Equipo de cobro, cartera asignada y desempeño de los últimos 30 días." />
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <p className="text-sm text-slate-600">{lista ? `${lista.length} cobradores` : "Cargando…"}</p>
          <Buscador valor={buscar} onCambio={(v) => { setBuscar(v); setPagina(1); }} placeholder="Nombre, correo, zona o prefijo" />
        </div>
        {error && <p className="px-4 py-3 text-sm text-red-700">{error}</p>}
        <Tabla columnas={columnas} filas={lista ? visibles : null} clave={(c) => c.id} />
        {lista && <Paginacion pagina={pagina} porPagina={porPagina} total={filtrados.length} onPagina={setPagina} onPorPagina={(n) => { setPorPagina(n); setPagina(1); }} />}
      </section>
    </Pagina>
  );
}
