"use client";

import { useEffect, useState } from "react";
import { Pagina, Panel, useApi } from "@/lib/panel";
import { FichaCuenta } from "@/lib/ficha";
import { Pagina as PaginaDatos, useCobradores, useDemorado, useListado } from "@/lib/listado";
import {
  Buscador, Columna, Encabezado, InsigniaEstado, Paginacion, Pestanas, Selector, Tabla, fechaCorta, hace, pesos, porcentaje,
} from "@/lib/ui";

interface Cuenta {
  id: string; numero: string; producto: string; estado: string; frecuencia: string; valor_total: number; valor_cuota: number;
  numero_cuotas: number; fecha_venta: string; cliente: string; documento: string; telefono: string | null; barrio: string | null;
  zona: string | null; cobrador: string | null; saldo: number; vencido: number; cuotas_pagadas: number; dias_mora: number | null;
  proxima: string | null; ultimo_pago: string | null;
}

export default function Cartera() {
  return <Panel><VistaCartera /></Panel>;
}

function VistaCartera() {
  const { api } = useApi();
  const [estado, setEstado] = useState("");
  const [cobrador, setCobrador] = useState("");
  const [zona, setZona] = useState("");
  const [orden, setOrden] = useState("mora");
  const [buscar, setBuscar] = useState("");
  const [cuenta, setCuenta] = useState<string | null>(null);
  const [zonas, setZonas] = useState<Array<{ id: string; nombre: string }>>([]);
  const cobradores = useCobradores();
  const b = useDemorado(buscar);
  const { datos, cargando, error, pagina, setPagina, porPagina, setPorPagina } =
    useListado<PaginaDatos<Cuenta>>("/cuentas", { estado, cobrador, zona, orden, buscar: b });

  useEffect(() => { api<Array<{ id: string; nombre: string }>>("/zonas").then(setZonas).catch(() => {}); }, [api]);

  const columnas: Columna<Cuenta>[] = [
    {
      titulo: "Cliente", celda: (c) => (
        <div><p className="font-medium text-slate-900">{c.cliente}</p><p className="text-xs text-slate-500">CC {c.documento} · {c.telefono}</p></div>
      ),
    },
    { titulo: "Venta", celda: (c) => <div><p>{c.producto}</p><p className="text-xs text-slate-500">{c.numero} · {fechaCorta(c.fecha_venta)}</p></div> },
    { titulo: "Zona / cobrador", celda: (c) => <div><p>{c.zona}</p><p className="text-xs text-slate-500">{c.cobrador}</p></div> },
    {
      titulo: "Cuotas", celda: (c) => (
        <div className="w-28">
          <p className="text-xs text-slate-600">{c.cuotas_pagadas} de {c.numero_cuotas} · {pesos.format(c.valor_cuota)}</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${porcentaje(c.cuotas_pagadas, c.numero_cuotas)}%` }} />
          </div>
        </div>
      ),
    },
    { titulo: "Saldo", derecha: true, celda: (c) => <b>{pesos.format(c.saldo)}</b> },
    { titulo: "Vencido", derecha: true, celda: (c) => c.vencido > 0 ? <span className="font-medium text-red-700">{pesos.format(c.vencido)}</span> : <span className="text-slate-400">—</span> },
    {
      titulo: "Mora", derecha: true, celda: (c) => c.dias_mora ? (
        <span className={`font-medium ${c.dias_mora > 30 ? "text-red-700" : "text-amber-700"}`}>{c.dias_mora} d</span>
      ) : <span className="text-slate-400">—</span>,
    },
    { titulo: "Último pago", celda: (c) => <span className="whitespace-nowrap text-slate-600">{c.ultimo_pago ? hace(c.ultimo_pago) : "Nunca"}</span> },
    { titulo: "Estado", celda: (c) => <InsigniaEstado estado={c.estado} /> },
  ];

  return (
    <Pagina>
      <Encabezado titulo="Cuentas por cobrar" subtitulo="Todas las ventas a crédito con su saldo, lo vencido y los días de mora. Toca una fila para ver la ficha." />
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <Pestanas valor={estado} onCambio={setEstado} opciones={[["", "Todas"], ["en_mora", "En mora"], ["activa", "Al día"], ["pagada", "Pagadas"]]} />
          <div className="ml-auto flex flex-wrap gap-2">
            <Selector valor={zona} onCambio={setZona} todos="Todas las zonas" opciones={zonas.map((z) => [z.id, z.nombre])} />
            <Selector valor={cobrador} onCambio={setCobrador} todos="Todos los cobradores" opciones={cobradores.map((c) => [c.id, c.nombre])} />
            <Selector valor={orden} onCambio={setOrden} opciones={[["mora", "Más días de mora"], ["saldo", "Mayor saldo"], ["cliente", "Cliente A-Z"], ["reciente", "Venta más reciente"]]} />
            <Buscador valor={buscar} onCambio={setBuscar} placeholder="Cliente, cédula, teléfono, venta o producto" />
          </div>
        </div>
        {error && <p className="px-4 py-3 text-sm text-red-700">{error}</p>}
        <Tabla columnas={columnas} filas={datos?.filas ?? null} clave={(c) => c.id} cargando={cargando} onFila={(c) => setCuenta(c.id)} />
        {datos && <Paginacion pagina={pagina} porPagina={porPagina} total={datos.total_filas} onPagina={setPagina} onPorPagina={setPorPagina} />}
      </section>
      <FichaCuenta id={cuenta} onCerrar={() => setCuenta(null)} />
    </Pagina>
  );
}
