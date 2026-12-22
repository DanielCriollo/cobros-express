"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Pagina, Panel, useApi } from "@/lib/panel";
import {
  Avatar, Barra, Encabezado, Icono, Insignia, Kpi, RESULTADOS, Tarjeta, fechaCorta, hace, numero, pesos, pesosCortos, porcentaje,
} from "@/lib/ui";

interface Tablero {
  hoy: { fecha: string; tareas: number; visitadas: number; con_pago: number; promesas: number; esperado: number; recaudado: number; recibos: number; recaudado_ayer: number };
  cartera: { cuentas_activas: number; cuentas_en_mora: number; clientes: number; saldo: number; vencido: number };
  mes: { recaudado: number; recibos: number };
  serie: Array<{ fecha: string; recaudado: number; tareas: number; con_pago: number }>;
  cobradores: Array<{ id: string; nombre: string; tareas: number; visitadas: number; esperado: number; recaudado: number; ultima_senal: string | null; ausente: boolean }>;
  resultados: Array<{ resultado: string; n: number }>;
  agenda: Array<{ fecha: string; tareas: number; esperado: number }>;
  cierres_pendientes: { cobradores: number; valor: number };
}

export default function Inicio() {
  return <Panel><VistaTablero /></Panel>;
}

function VistaTablero() {
  const { api, nombre } = useApi();
  const [t, setT] = useState<Tablero | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const cargar = () => api<Tablero>("/tablero").then(setT).catch((e) => setError(e.message));
    cargar();
    const i = setInterval(cargar, 30_000);
    return () => clearInterval(i);
  }, [api]);

  const saludo = (() => {
    const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Bogota", hour: "numeric", hour12: false }));
    return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
  })();

  return (
    <Pagina>
      <Encabezado titulo={`${saludo}, ${nombre.split(" ")[0]}`} subtitulo="Así va la operación de cobro hoy. Se actualiza cada 30 segundos."
        acciones={<Link href="/cobros" className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700"><Icono nombre="ruta" className="h-4 w-4" />Ver cobros del día</Link>} />
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!t ? <Esqueleto /> : (
        <>
          {t.cierres_pendientes.cobradores > 0 && (
            <Link href="/cierre" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
              <Icono nombre="alerta" className="h-5 w-5 text-amber-600" />
              <span><b>{t.cierres_pendientes.cobradores} cobrador{t.cierres_pendientes.cobradores === 1 ? "" : "es"}</b> con caja sin cerrar de días anteriores
                por {pesos.format(t.cierres_pendientes.valor)}.</span>
              <span className="ml-auto font-medium">Ir a cierre de caja →</span>
            </Link>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi etiqueta="Recaudo de hoy" icono="dinero" tono="verde" valor={pesos.format(t.hoy.recaudado)}
              avance={porcentaje(t.hoy.recaudado, t.hoy.esperado)}
              detalle={<>{porcentaje(t.hoy.recaudado, t.hoy.esperado)}% de {pesosCortos(t.hoy.esperado)} programado · {t.hoy.recibos} recibos</>} />
            <Kpi etiqueta="Visitas realizadas" icono="ruta" valor={`${numero(t.hoy.visitadas)} / ${numero(t.hoy.tareas)}`}
              avance={porcentaje(t.hoy.visitadas, t.hoy.tareas)}
              detalle={<>Efectividad {porcentaje(t.hoy.con_pago, t.hoy.visitadas)}% · {t.hoy.promesas} promesas de pago</>} />
            <Kpi etiqueta="Recaudo del mes" icono="calendario" valor={pesosCortos(t.mes.recaudado)}
              detalle={<>{numero(t.mes.recibos)} recibos · último día hábil {pesosCortos(t.hoy.recaudado_ayer)}</>} />
            <Kpi etiqueta="Cartera vencida" icono="alerta" tono="rojo" valor={pesosCortos(t.cartera.vencido)}
              avance={porcentaje(t.cartera.vencido, t.cartera.saldo)}
              detalle={<>{t.cartera.cuentas_en_mora} de {t.cartera.cuentas_activas} cuentas en mora · saldo total {pesosCortos(t.cartera.saldo)}</>} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Tarjeta titulo="Recaudo diario · últimos 30 días" className="xl:col-span-2"
              accion={<span className="text-xs text-slate-500">Total {pesosCortos(t.serie.reduce((s, d) => s + d.recaudado, 0))}</span>}>
              <GraficoRecaudo serie={t.serie} />
            </Tarjeta>
            <Tarjeta titulo="Resultado de visitas · últimos 7 días">
              <Resultados datos={t.resultados} />
            </Tarjeta>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Tarjeta titulo="Avance por cobrador · hoy" className="xl:col-span-2" sinRelleno
              accion={<Link href="/cobradores" className="text-xs font-medium text-blue-700 hover:underline">Ver equipo</Link>}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5">Cobrador</th><th className="px-3">Visitas</th><th className="px-3 text-right">Recaudado</th><th className="px-5 text-right">Señal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {t.cobradores.map((c) => (
                    <tr key={c.id} className="text-slate-800">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3">
                          <Avatar nombre={c.nombre} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{c.nombre}</p>
                            {c.ausente && <Insignia tono="ambar">Ausente hoy</Insignia>}
                          </div>
                        </div>
                      </td>
                      <td className="w-56 px-3">
                        {c.tareas > 0 ? (
                          <div className="flex items-center gap-2">
                            <Barra valor={porcentaje(c.visitadas, c.tareas)} className="flex-1" />
                            <span className="w-12 text-right text-xs tabular-nums text-slate-600">{c.visitadas}/{c.tareas}</span>
                          </div>
                        ) : <span className="text-xs text-slate-500">Sin ruta</span>}
                      </td>
                      <td className="px-3 text-right tabular-nums">
                        <p className="font-medium">{pesos.format(c.recaudado)}</p>
                        {c.esperado > 0 && <p className="text-xs text-slate-500">de {pesosCortos(c.esperado)}</p>}
                      </td>
                      <td className="px-5 text-right text-xs text-slate-600">{c.ausente ? "—" : hace(c.ultima_senal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tarjeta>
            <div className="space-y-6">
              <Tarjeta titulo="Agenda de los próximos días">
                <ul className="space-y-3">
                  {t.agenda.map((d) => (
                    <li key={d.fecha} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{fechaCorta(d.fecha)}</span>
                      <span className="text-right">
                        <span className="font-medium text-slate-900">{d.tareas} visitas</span>
                        <span className="ml-2 text-slate-500">{pesosCortos(d.esperado)}</span>
                      </span>
                    </li>
                  ))}
                  {t.agenda.length === 0 && <li className="text-sm text-slate-500">No hay visitas programadas.</li>}
                </ul>
              </Tarjeta>
              <Tarjeta titulo="Cartera">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div><dt className="text-slate-500">Clientes</dt><dd className="text-lg font-semibold">{numero(t.cartera.clientes)}</dd></div>
                  <div><dt className="text-slate-500">Cuentas activas</dt><dd className="text-lg font-semibold">{numero(t.cartera.cuentas_activas)}</dd></div>
                  <div><dt className="text-slate-500">Saldo por cobrar</dt><dd className="text-lg font-semibold">{pesosCortos(t.cartera.saldo)}</dd></div>
                  <div><dt className="text-slate-500">Índice de mora</dt><dd className="text-lg font-semibold text-red-700">{porcentaje(t.cartera.cuentas_en_mora, t.cartera.cuentas_activas)}%</dd></div>
                </dl>
              </Tarjeta>
            </div>
          </div>
        </>
      )}
    </Pagina>
  );
}

/** Barras verticales de recaudo por día, con tooltip al pasar el mouse. */
function GraficoRecaudo({ serie }: { serie: Tablero["serie"] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const max = Math.max(1, ...serie.map((d) => d.recaudado));
  // Marcas del eje: 0, la mitad y el máximo redondeado
  const tope = Math.ceil(max / 2_000_000) * 2_000_000;
  const d = activo != null ? serie[activo] : null;
  return (
    <div>
      <div className="relative flex h-56 gap-3">
        <div className="flex flex-col justify-between pb-6 text-right text-[11px] tabular-nums text-slate-500">
          <span>{pesosCortos(tope)}</span><span>{pesosCortos(tope / 2)}</span><span>$ 0</span>
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
          <div className="absolute inset-x-0 top-[calc(50%-12px)] border-t border-dashed border-slate-200" />
          <div className="absolute inset-x-0 bottom-6 border-t border-slate-300" />
          <div className="absolute inset-x-0 bottom-6 top-0 flex items-end gap-[2px]" onMouseLeave={() => setActivo(null)}>
            {serie.map((p, i) => (
              <div key={p.fecha} className="flex h-full flex-1 items-end" onMouseEnter={() => setActivo(i)}>
                <div className={`w-full rounded-t-[4px] ${i === serie.length - 1 ? "bg-blue-400" : "bg-blue-600"} ${activo === i ? "opacity-100" : activo != null ? "opacity-60" : ""}`}
                  style={{ height: `${(p.recaudado / tope) * 100}%`, minHeight: p.recaudado > 0 ? 2 : 0 }} />
              </div>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex justify-between text-[11px] text-slate-500">
            <span>{fechaCorta(serie[0].fecha)}</span><span>{fechaCorta(serie[Math.floor(serie.length / 2)].fecha)}</span><span>Hoy</span>
          </div>
          {d && activo != null && (
            <div className="pointer-events-none absolute -top-2 z-10 w-48 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${((activo + 0.5) / serie.length) * 100}%` }}>
              <p className="font-medium">{fechaCorta(d.fecha)}</p>
              <p className="mt-1 text-sm font-semibold">{pesos.format(d.recaudado)}</p>
              <p className="text-slate-300">{d.tareas} visitas · {d.con_pago} con pago</p>
            </div>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">La barra clara es el día de hoy (en curso). Los domingos no hay ruta.</p>
    </div>
  );
}

function Resultados({ datos }: { datos: Tablero["resultados"] }) {
  const total = datos.reduce((s, d) => s + d.n, 0);
  const max = Math.max(1, ...datos.map((d) => d.n));
  return (
    <ul className="space-y-3.5">
      {datos.map((d) => (
        <li key={d.resultado} className="text-sm">
          <div className="mb-1 flex justify-between">
            <span className="text-slate-700">{RESULTADOS[d.resultado] ?? d.resultado}</span>
            <span className="tabular-nums text-slate-900"><b>{numero(d.n)}</b> <span className="text-slate-500">· {porcentaje(d.n, total)}%</span></span>
          </div>
          <Barra valor={(d.n / max) * 100} color="bg-slate-700" />
        </li>
      ))}
    </ul>
  );
}

function Esqueleto() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200/60" />)}
    </div>
  );
}
