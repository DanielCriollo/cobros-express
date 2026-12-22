"use client";

import { useCallback, useEffect, useState } from "react";
import { Pagina, Panel, pesos, useApi } from "@/lib/panel";
import { Avatar, Boton, Encabezado, Insignia, Kpi, estiloCampo } from "@/lib/ui";

interface Recibo { id: string; numero_recibo: string; valor: number; recibido_en: string; cierre_id: string | null; con_evidencia: boolean; cliente: string; cuenta: string }
interface Cierre { total_esperado: number; total_entregado: number; diferencia: number; nota: string | null; recibido_por: string; creado_en: string }
interface FilaCobrador {
  id: string;
  nombre: string;
  ultima_sincronizacion: string | null;
  recibos: Recibo[];
  total_efectivo: number;
  sin_cerrar: number;
  cierre: Cierre | null;
}
interface Respuesta { fecha: string; cobradores: FilaCobrador[] }

const hora = (f: string) => new Date(f).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit" });
const soloNumeros = (s: string) => Number(s.replace(/\D/g, "") || 0);

export default function CierreCaja() {
  return <Panel><Cierres /></Panel>;
}

function Cierres() {
  const { api } = useApi();
  const [fecha, setFecha] = useState("");
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(() => {
    api<Respuesta>(`/cierres${fecha ? `?fecha=${fecha}` : ""}`)
      .then((r) => { setDatos(r); if (!fecha) setFecha(r.fecha); })
      .catch((e) => setError(e.message));
  }, [api, fecha]);
  useEffect(cargar, [cargar]);

  const totalDia = datos?.cobradores.reduce((t, c) => t + c.total_efectivo, 0) ?? 0;

  return (
    <Pagina>
      <Encabezado titulo="Cierre de caja" subtitulo="Cuenta el efectivo que entrega cada cobrador y regístralo. La diferencia queda guardada."
        acciones={<input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} className={estiloCampo} />} />
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {datos && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi etiqueta="Efectivo registrado en el día" icono="dinero" tono="verde" valor={pesos.format(totalDia)}
            detalle={`${datos.cobradores.reduce((t, c) => t + c.recibos.length, 0)} recibos`} />
          <Kpi etiqueta="Cajas cerradas" icono="check" valor={`${datos.cobradores.filter((c) => c.cierre).length} / ${datos.cobradores.filter((c) => c.recibos.length).length}`}
            detalle="Cobradores con recibos en el día" />
          <Kpi etiqueta="Pendiente por recibir" icono="caja" tono="ambar" valor={pesos.format(datos.cobradores.reduce((t, c) => t + (c.cierre ? 0 : c.sin_cerrar), 0))}
            detalle={`Diferencias del día: ${pesos.format(datos.cobradores.reduce((t, c) => t + (c.cierre?.diferencia ?? 0), 0))}`} />
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr><th className="px-4 py-3">Cobrador</th><th className="px-3 py-3">Recibos</th><th className="px-3 py-3">Efectivo registrado</th><th className="px-3 py-3">Cierre</th><th className="px-4" /></tr>
          </thead>
          <tbody>
            {datos?.cobradores.map((c) => (
              <Fila key={c.id} c={c} fecha={datos.fecha} abierto={abierto === c.id}
                onAbrir={() => setAbierto(abierto === c.id ? null : c.id)} onCambio={cargar} />
            ))}
          </tbody>
        </table>
      </div>
    </Pagina>
  );
}

function Fila({ c, fecha, abierto, onAbrir, onCambio }: {
  c: FilaCobrador; fecha: string; abierto: boolean; onAbrir: () => void; onCambio: () => void;
}) {
  const { api } = useApi();
  const [entregado, setEntregado] = useState("");
  const [nota, setNota] = useState("");
  const [anulando, setAnulando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");

  async function cerrar() {
    setError("");
    try {
      await api("/cierres", { method: "POST", body: JSON.stringify({ cobrador_id: c.id, fecha, total_entregado: soloNumeros(entregado), nota: nota || undefined }) });
      onCambio();
    } catch (e) { setError((e as Error).message); }
  }

  async function anular(id: string) {
    setError("");
    try {
      await api(`/pagos/${id}/anular`, { method: "POST", body: JSON.stringify({ motivo }) });
      setAnulando(null);
      setMotivo("");
      onCambio();
    } catch (e) { setError((e as Error).message); }
  }

  const dif = c.cierre?.diferencia ?? 0;
  return (
    <>
      <tr className="border-t border-slate-100 align-top">
        <td className="px-4 py-3">
          <div className="flex items-center gap-3"><Avatar nombre={c.nombre} /><div><div className="font-medium">{c.nombre}</div>
          <div className="text-xs text-slate-600">
            {c.ultima_sincronizacion ? `Última sincronización ${new Date(c.ultima_sincronizacion).toLocaleString("es-CO", { timeZone: "America/Bogota" })}` : "Sin sincronizaciones"}
          </div></div></div>
        </td>
        <td className="px-3 py-3">{c.recibos.length}</td>
        <td className="px-3 py-3 font-semibold tabular-nums">{pesos.format(c.total_efectivo)}</td>
        <td className="px-3 py-3">
          {c.cierre ? (
            <div>
              <div>Entregó {pesos.format(c.cierre.total_entregado)}</div>
              <div className="mt-1"><Insignia tono={dif === 0 ? "verde" : dif < 0 ? "rojo" : "ambar"}>{dif === 0 ? "Cuadra" : dif < 0 ? `Faltan ${pesos.format(-dif)}` : `Sobran ${pesos.format(dif)}`}</Insignia></div>
              {c.cierre.nota && <div className="text-xs text-slate-600">{c.cierre.nota}</div>}
            </div>
          ) : c.recibos.length === 0 ? <span className="text-slate-500">Sin recibos</span> : (
            <div className="flex flex-wrap items-center gap-2">
              <input value={entregado} onChange={(e) => setEntregado(e.target.value)} placeholder="Efectivo entregado" inputMode="numeric"
                className={`${estiloCampo} w-40`} />
              <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional)"
                className={`${estiloCampo} w-40`} />
              <Boton onClick={cerrar} disabled={!entregado}>Cerrar caja</Boton>
            </div>
          )}
          {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
        </td>
        <td className="px-4 py-3 text-right">
          {c.recibos.length > 0 && <Boton variante="secundario" onClick={onAbrir}>{abierto ? "Ocultar" : "Ver recibos"}</Boton>}
        </td>
      </tr>
      {abierto && (
        <tr className="bg-slate-50">
          <td colSpan={5} className="px-4 py-2">
            <table className="w-full text-sm">
              <tbody>
                {c.recibos.map((r) => (
                  <tr key={r.id} className="border-t border-slate-200">
                    <td className="py-1.5">{r.numero_recibo}</td>
                    <td>{hora(r.recibido_en)}</td>
                    <td>{r.cliente} · {r.cuenta}</td>
                    <td>{pesos.format(r.valor)}</td>
                    <td>{r.con_evidencia ? "con foto" : ""}</td>
                    <td className="text-right">
                      {r.cierre_id ? <span className="text-slate-500">cerrado</span> : anulando === r.id ? (
                        <span className="flex justify-end gap-2">
                          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo"
                            className="w-40 rounded border border-slate-300 px-2 py-0.5 text-slate-900 placeholder:text-slate-500" />
                          <button onClick={() => anular(r.id)} disabled={!motivo.trim()} className="text-red-700 underline disabled:opacity-40">Confirmar</button>
                          <button onClick={() => setAnulando(null)} className="text-slate-600 underline">Cancelar</button>
                        </span>
                      ) : (
                        <button onClick={() => setAnulando(r.id)} className="text-red-700 underline">Anular</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
