"use client";

import { useEffect, useState } from "react";
import { useApi } from "./panel";
import { Cajon, Insignia, InsigniaEstado, RESULTADOS, Pestanas, fechaCorta, fechaHora, numero, pesos, porcentaje, Barra } from "./ui";

interface Ficha {
  id: string; numero: string; producto: string; estado: string; frecuencia: string; valor_total: number; cuota_inicial: number;
  valor_cuota: number; numero_cuotas: number; fecha_venta: string; cobrador: string | null; zona: string | null;
  cliente: string; tipo_documento: string; documento: string; telefono: string | null; direccion: string; barrio: string | null;
  ciudad: string; referencia_ubicacion: string | null; referencia_nombre: string | null; referencia_telefono: string | null;
  lat: number | null; lon: number | null;
  cuotas: Array<{ numero: number; vence: string; valor: number; pagado: number; estado: string }>;
  pagos: Array<{ id: string; numero_recibo: string; valor: number; recibido_en: string; estado: string; motivo_anulacion: string | null; cobrador: string; cerrado: boolean }>;
  visitas: Array<{ id: string; registrada_en: string; resultado: string; nota: string | null; promesa_fecha: string | null; cobrador: string }>;
}

const FRECUENCIA: Record<string, string> = { diaria: "Diaria", semanal: "Semanal", quincenal: "Quincenal", mensual: "Mensual" };
const ESTADO_CUOTA: Record<string, string> = { pagada: "Pagada", parcial: "Parcial", vencida: "Vencida", pendiente: "Por vencer" };

/** Ficha completa de una venta a crédito: cliente, plan de cuotas, pagos y visitas. */
export function FichaCuenta({ id, onCerrar }: { id: string | null; onCerrar: () => void }) {
  const { api } = useApi();
  const [cargada, setCargada] = useState<Ficha | null>(null);
  const [elegida, setElegida] = useState({ id: "", pestana: "cuotas" });
  const f = cargada && cargada.id === id ? cargada : null;
  const pestana = elegida.id === id ? elegida.pestana : "cuotas";
  const setPestana = (p: string) => setElegida({ id: id ?? "", pestana: p });

  useEffect(() => {
    if (id) api<Ficha>(`/cuentas/${id}`).then(setCargada).catch(() => {});
  }, [id, api]);

  const pagado = f ? f.cuotas.reduce((s, q) => s + q.pagado, 0) : 0;
  const totalCuotas = f ? f.cuotas.reduce((s, q) => s + q.valor, 0) : 0;
  const saldo = totalCuotas - pagado;

  return (
    <Cajon abierto={!!id} onCerrar={onCerrar} titulo={f ? (
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Venta {f.numero}</p>
        <p className="truncate text-lg font-semibold">{f.cliente}</p>
      </div>
    ) : <p className="text-slate-500">Cargando…</p>}>
      {f && (
        <div className="space-y-6 text-sm text-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <InsigniaEstado estado={f.estado} />
            <Insignia>{f.producto}</Insignia>
            <Insignia>{FRECUENCIA[f.frecuencia]} · {f.numero_cuotas} cuotas de {pesos.format(f.valor_cuota)}</Insignia>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Dato titulo="Valor de la venta" valor={pesos.format(f.valor_total)} />
            <Dato titulo="Pagado" valor={pesos.format(pagado + f.cuota_inicial)} />
            <Dato titulo="Saldo" valor={pesos.format(saldo)} fuerte />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs text-slate-600">
              <span>Avance del crédito</span><span>{porcentaje(pagado, totalCuotas)}%</span>
            </div>
            <Barra valor={porcentaje(pagado, totalCuotas)} color="bg-emerald-600" />
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-slate-50 p-4">
            <Campo t="Documento" v={`${f.tipo_documento} ${f.documento}`} />
            <Campo t="Teléfono" v={f.telefono ? <a className="text-blue-700 hover:underline" href={`tel:${f.telefono}`}>{f.telefono}</a> : "—"} />
            <Campo t="Dirección" v={`${f.direccion}, ${f.barrio ?? ""}, ${f.ciudad}`} />
            <Campo t="Indicaciones" v={f.referencia_ubicacion ?? "—"} />
            <Campo t="Referencia personal" v={f.referencia_nombre ? `${f.referencia_nombre} · ${f.referencia_telefono ?? ""}` : "—"} />
            <Campo t="Cobrador · zona" v={`${f.cobrador ?? "Sin asignar"} · ${f.zona ?? "—"}`} />
            <Campo t="Fecha de venta" v={fechaCorta(f.fecha_venta)} />
            <Campo t="Ubicación" v={f.lat != null ? (
              <a className="text-blue-700 hover:underline" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${f.lat},${f.lon}`}>Ver en el mapa</a>) : "—"} />
          </dl>

          <Pestanas valor={pestana} onCambio={setPestana} opciones={[
            ["cuotas", "Plan de cuotas", f.cuotas.length], ["pagos", "Pagos", f.pagos.length], ["visitas", "Visitas", f.visitas.length]]} />

          {pestana === "cuotas" && (
            <table className="w-full">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-500"><th className="py-2">#</th><th>Vence</th><th className="text-right">Valor</th><th className="text-right">Pagado</th><th className="text-right">Estado</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {f.cuotas.map((q) => (
                  <tr key={q.numero}>
                    <td className="py-2 text-slate-500">{q.numero}</td>
                    <td>{fechaCorta(q.vence)}</td>
                    <td className="text-right tabular-nums">{pesos.format(q.valor)}</td>
                    <td className="text-right tabular-nums">{q.pagado ? pesos.format(q.pagado) : "—"}</td>
                    <td className="text-right"><InsigniaEstado estado={q.estado === "pagada" ? "pagada_cuota" : q.estado} texto={ESTADO_CUOTA[q.estado]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pestana === "pagos" && (
            <ul className="divide-y divide-slate-100">
              {f.pagos.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium">{p.numero_recibo} <span className="font-normal text-slate-500">· {p.cobrador}</span></p>
                    <p className="text-xs text-slate-500">{fechaHora(p.recibido_en)}{p.motivo_anulacion ? ` · ${p.motivo_anulacion}` : ""}</p>
                  </div>
                  <div className="text-right">
                    <p className={`tabular-nums font-medium ${p.estado === "anulado" ? "text-slate-400 line-through" : ""}`}>{pesos.format(p.valor)}</p>
                    {p.estado === "anulado" ? <InsigniaEstado estado="anulado" texto="Anulado" /> : p.cerrado ? <Insignia tono="verde">En caja</Insignia> : <Insignia tono="ambar">Sin cerrar</Insignia>}
                  </div>
                </li>
              ))}
              {f.pagos.length === 0 && <li className="py-6 text-center text-slate-500">Todavía no hay pagos.</li>}
            </ul>
          )}
          {pestana === "visitas" && (
            <ul className="divide-y divide-slate-100">
              {f.visitas.map((v) => (
                <li key={v.id} className="py-2.5">
                  <div className="flex justify-between">
                    <p className="font-medium">{RESULTADOS[v.resultado] ?? v.resultado}</p>
                    <p className="text-xs text-slate-500">{fechaHora(v.registrada_en)}</p>
                  </div>
                  <p className="text-xs text-slate-600">
                    {v.cobrador}{v.promesa_fecha ? ` · promete pagar el ${fechaCorta(v.promesa_fecha)}` : ""}{v.nota ? ` · “${v.nota}”` : ""}
                  </p>
                </li>
              ))}
              {f.visitas.length === 0 && <li className="py-6 text-center text-slate-500">Sin visitas registradas.</li>}
            </ul>
          )}
          <p className="text-xs text-slate-500">{numero(f.cuotas.filter((q) => q.estado === "pagada").length)} de {f.numero_cuotas} cuotas pagadas.</p>
        </div>
      )}
    </Cajon>
  );
}

function Dato({ titulo, valor, fuerte }: { titulo: string; valor: string; fuerte?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <p className="text-xs text-slate-500">{titulo}</p>
      <p className={`mt-1 tabular-nums ${fuerte ? "text-lg font-semibold text-slate-900" : "font-medium"}`}>{valor}</p>
    </div>
  );
}
function Campo({ t, v }: { t: string; v: React.ReactNode }) {
  return <div><dt className="text-xs text-slate-500">{t}</dt><dd className="mt-0.5 text-slate-900">{v}</dd></div>;
}
