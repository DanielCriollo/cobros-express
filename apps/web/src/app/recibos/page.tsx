"use client";

import { useState } from "react";
import { Pagina, Panel } from "@/lib/panel";
import { FichaCuenta } from "@/lib/ficha";
import { Pagina as PaginaDatos, useCobradores, useDemorado, useListado } from "@/lib/listado";
import {
  Buscador, Columna, Encabezado, Insignia, InsigniaEstado, Paginacion, Pestanas, Selector, Tabla, estiloCampo, fechaHora, numero, pesos,
} from "@/lib/ui";

interface Recibo {
  id: string; numero_recibo: string; valor: number; recibido_en: string; estado: string; motivo_anulacion: string | null;
  con_evidencia: boolean; cerrado: boolean; cobrador: string; cuenta_id: string; cuenta: string; producto: string; cliente: string; documento: string;
}
interface Respuesta extends PaginaDatos<Recibo> { total_valor: number; anulados: number }

const hoyIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const haceDias = (n: number) => {
  const d = new Date(`${hoyIso()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

export default function Recibos() {
  return <Panel><VistaRecibos /></Panel>;
}

function VistaRecibos() {
  const [desde, setDesde] = useState(haceDias(29));
  const [hasta, setHasta] = useState(hoyIso());
  const [cobrador, setCobrador] = useState("");
  const [estado, setEstado] = useState("");
  const [buscar, setBuscar] = useState("");
  const [cuenta, setCuenta] = useState<string | null>(null);
  const cobradores = useCobradores();
  const b = useDemorado(buscar);
  const { datos, cargando, error, pagina, setPagina, porPagina, setPorPagina } =
    useListado<Respuesta>("/pagos", { desde, hasta, cobrador, estado, buscar: b });

  const columnas: Columna<Recibo>[] = [
    { titulo: "Recibo", celda: (r) => <span className="font-mono text-[13px] font-medium text-slate-900">{r.numero_recibo}</span> },
    { titulo: "Fecha", celda: (r) => <span className="whitespace-nowrap text-slate-600">{fechaHora(r.recibido_en)}</span> },
    { titulo: "Cliente", celda: (r) => <div><p className="font-medium text-slate-900">{r.cliente}</p><p className="text-xs text-slate-500">CC {r.documento}</p></div> },
    { titulo: "Venta", celda: (r) => <div><p>{r.producto}</p><p className="text-xs text-slate-500">{r.cuenta}</p></div> },
    { titulo: "Cobrador", celda: (r) => <span className="whitespace-nowrap">{r.cobrador}</span> },
    {
      titulo: "Valor", derecha: true, celda: (r) => (
        <span className={`font-semibold ${r.estado === "anulado" ? "text-slate-400 line-through" : "text-slate-900"}`}>{pesos.format(r.valor)}</span>
      ),
    },
    {
      titulo: "Estado", celda: (r) => r.estado === "anulado"
        ? <span title={r.motivo_anulacion ?? ""}><InsigniaEstado estado="anulado" texto="Anulado" /></span>
        : r.cerrado ? <Insignia tono="verde">En caja</Insignia> : <Insignia tono="ambar">Sin cerrar</Insignia>,
    },
    { titulo: "Evidencia", celda: (r) => r.con_evidencia ? <Insignia tono="azul">Foto</Insignia> : <span className="text-slate-400">—</span> },
  ];

  return (
    <Pagina>
      <Encabezado titulo="Recibos" subtitulo="Libro de todos los pagos registrados en campo. Los anulados se conservan para auditoría."
        acciones={
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <input type="date" value={desde} max={hasta} onChange={(e) => e.target.value && setDesde(e.target.value)} className={estiloCampo} />
            <span>a</span>
            <input type="date" value={hasta} min={desde} onChange={(e) => e.target.value && setHasta(e.target.value)} className={estiloCampo} />
          </div>
        } />
      {datos && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Resumen t="Recaudo del período" v={pesos.format(datos.total_valor)} />
          <Resumen t="Recibos emitidos" v={numero(datos.total_filas)} />
          <Resumen t="Recibos anulados" v={numero(datos.anulados)} />
        </div>
      )}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <Pestanas valor={estado} onCambio={setEstado} opciones={[["", "Todos"], ["valido", "Válidos"], ["anulado", "Anulados"]]} />
          <div className="ml-auto flex flex-wrap gap-2">
            <Selector valor={cobrador} onCambio={setCobrador} todos="Todos los cobradores" opciones={cobradores.map((c) => [c.id, c.nombre])} />
            <Buscador valor={buscar} onCambio={setBuscar} placeholder="N.º de recibo, cliente, cédula o venta" />
          </div>
        </div>
        {error && <p className="px-4 py-3 text-sm text-red-700">{error}</p>}
        <Tabla columnas={columnas} filas={datos?.filas ?? null} clave={(r) => r.id} cargando={cargando} onFila={(r) => setCuenta(r.cuenta_id)} />
        {datos && <Paginacion pagina={pagina} porPagina={porPagina} total={datos.total_filas} onPagina={setPagina} onPorPagina={setPorPagina} />}
      </section>
      <FichaCuenta id={cuenta} onCerrar={() => setCuenta(null)} />
    </Pagina>
  );
}

function Resumen({ t, v }: { t: string; v: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <p className="text-sm text-slate-600">{t}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{v}</p>
    </div>
  );
}
