"use client";

import { useState } from "react";
import { Pagina, Panel } from "@/lib/panel";
import { FichaCuenta } from "@/lib/ficha";
import { Pagina as PaginaDatos, useCobradores, useDemorado, useListado } from "@/lib/listado";
import {
  Avatar, Buscador, Columna, Encabezado, Icono, Insignia, InsigniaEstado, Kpi, Paginacion, Pestanas, Selector, Tabla,
  estiloCampo, fechaLarga, numero, pesos, pesosCortos, porcentaje,
} from "@/lib/ui";

interface Tarea {
  id: string; fecha: string; tipo: string; estado: string; prioridad: number; orden: number | null; valor_esperado: number | null;
  cobrador: string | null; cliente: string; documento: string; direccion: string; barrio: string | null;
  cuenta_id: string | null; cuenta: string | null; producto: string | null; saldo: number; recaudado: number; nota: string | null;
}
interface Respuesta extends PaginaDatos<Tarea> {
  fecha: string; total: number; visitadas: number; con_pago: number; en_mora: number; esperado: number; recaudado: number;
  por_estado: Record<string, number>;
}

const hoyIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const mover = (iso: string, dias: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const TIPOS: Record<string, string> = { extraordinaria: "Extraordinaria", promesa: "Promesa" };

export default function Cobros() {
  return <Panel><CobrosDelDia /></Panel>;
}

function CobrosDelDia() {
  const [fecha, setFecha] = useState(hoyIso());
  const [cobrador, setCobrador] = useState("");
  const [estado, setEstado] = useState("");
  const [buscar, setBuscar] = useState("");
  const [cuenta, setCuenta] = useState<string | null>(null);
  const cobradores = useCobradores();
  const b = useDemorado(buscar);
  const { datos, cargando, error, pagina, setPagina, porPagina, setPorPagina } =
    useListado<Respuesta>("/tareas", { fecha, cobrador, estado, buscar: b });

  const pe = datos?.por_estado ?? {};
  const esHoy = fecha === hoyIso();
  const futuro = fecha > hoyIso();

  const columnas: Columna<Tarea>[] = [
    { titulo: "#", celda: (t) => <span className="text-slate-500">{t.orden ?? "—"}</span>, clase: "w-10" },
    {
      titulo: "Cliente", celda: (t) => (
        <div>
          <p className="font-medium text-slate-900">{t.cliente}</p>
          <p className="text-xs text-slate-500">CC {t.documento}{t.cuenta ? ` · ${t.cuenta}` : ""}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {t.prioridad > 0 && <Insignia tono="rojo">En mora</Insignia>}
            {TIPOS[t.tipo] && <Insignia tono="violeta">{TIPOS[t.tipo]}</Insignia>}
          </div>
        </div>
      ),
    },
    { titulo: "Dirección", celda: (t) => <div><p>{t.direccion}</p><p className="text-xs text-slate-500">{t.barrio}</p></div> },
    { titulo: "Cobrador", celda: (t) => t.cobrador ? <div className="flex items-center gap-2"><Avatar nombre={t.cobrador} className="h-7 w-7 text-[10px]" /><span className="whitespace-nowrap">{t.cobrador}</span></div> : <Insignia tono="ambar">Sin asignar</Insignia> },
    { titulo: "Producto", celda: (t) => <span className="text-slate-700">{t.producto ?? t.nota ?? "—"}</span> },
    { titulo: "Por cobrar", derecha: true, celda: (t) => t.valor_esperado ? pesos.format(t.valor_esperado) : "—" },
    { titulo: "Recaudado", derecha: true, celda: (t) => t.recaudado ? <b className="text-emerald-700">{pesos.format(t.recaudado)}</b> : <span className="text-slate-400">—</span> },
    { titulo: "Estado", celda: (t) => <InsigniaEstado estado={t.estado} /> },
  ];

  return (
    <Pagina>
      <Encabezado titulo="Cobros del día"
        subtitulo={<span>{fechaLarga(fecha)}{esHoy ? " · hoy" : futuro ? " · programado" : ""}</span>}
        acciones={
          <div className="flex items-center gap-1">
            <button onClick={() => setFecha(mover(fecha, -1))} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50" aria-label="Día anterior"><Icono nombre="izq" className="h-4 w-4" /></button>
            <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} className={estiloCampo} />
            <button onClick={() => setFecha(mover(fecha, 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50" aria-label="Día siguiente"><Icono nombre="der" className="h-4 w-4" /></button>
            {!esHoy && <button onClick={() => setFecha(hoyIso())} className="ml-1 h-9 rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-blue-50">Hoy</button>}
          </div>
        } />

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi etiqueta="Visitas" icono="ruta" valor={`${numero(datos.visitadas)} / ${numero(datos.total)}`} avance={porcentaje(datos.visitadas, datos.total)}
            detalle={`${datos.en_mora} clientes en mora en la ruta`} />
          <Kpi etiqueta="Recaudado" icono="dinero" tono="verde" valor={pesos.format(datos.recaudado)} avance={porcentaje(datos.recaudado, datos.esperado)}
            detalle={`${porcentaje(datos.recaudado, datos.esperado)}% de ${pesosCortos(datos.esperado)} programado`} />
          <Kpi etiqueta="Efectividad" icono="check" valor={`${porcentaje(datos.con_pago, datos.visitadas)}%`}
            detalle={`${datos.con_pago} de ${datos.visitadas} visitas terminaron con pago`} />
          <Kpi etiqueta="Pendientes" icono="alerta" tono="ambar" valor={numero(pe.pendiente ?? 0)}
            detalle={`${pe.promesa ?? 0} promesas · ${pe.no_pago ?? 0} sin pago`} />
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <Pestanas valor={estado} onCambio={setEstado} opciones={[
            ["", "Todas", datos?.total], ["pendiente", "Pendientes", pe.pendiente ?? 0], ["hechas", "Visitadas", datos?.visitadas],
            ["cobrado", "Cobradas", pe.cobrado ?? 0], ["abono", "Abonos", pe.abono ?? 0], ["promesa", "Promesas", pe.promesa ?? 0],
            ["no_pago", "No pagó", pe.no_pago ?? 0]]} />
          <div className="ml-auto flex flex-wrap gap-2">
            <Selector valor={cobrador} onCambio={setCobrador} todos="Todos los cobradores" opciones={cobradores.map((c) => [c.id, c.nombre])} />
            <Buscador valor={buscar} onCambio={setBuscar} placeholder="Cliente, cédula, dirección o venta" />
          </div>
        </div>
        {error && <p className="px-4 py-3 text-sm text-red-700">{error}</p>}
        <Tabla columnas={columnas} filas={datos?.filas ?? null} clave={(t) => t.id} cargando={cargando}
          onFila={(t) => t.cuenta_id && setCuenta(t.cuenta_id)} vacio="No hay visitas para este día con estos filtros." />
        {datos && <Paginacion pagina={pagina} porPagina={porPagina} total={datos.total_filas} onPagina={setPagina} onPorPagina={setPorPagina} />}
      </section>
      <FichaCuenta id={cuenta} onCerrar={() => setCuenta(null)} />
    </Pagina>
  );
}
