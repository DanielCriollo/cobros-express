"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import { ESTADOS, Panel, pesos, useApi } from "@/lib/panel";
import { Avatar, Barra } from "@/lib/ui";

const enLinea = (f: string | null) => !!f && Date.now() - Date.parse(f) < 15 * 60_000;

interface Ultima {
  cobrador_id: string;
  nombre: string;
  registrada_en: string | null;
  lat: number | null;
  lon: number | null;
  bateria: number | null;
  tareas: number;
  visitadas: number;
  recaudado: number;
}
interface Tarea { id: string; cobrador_id: string | null; cliente: string; estado: string; lat: number | null; lon: number | null; valor_esperado: number | null }
interface Punto { lat: number; lon: number }

const COLOR: Record<string, string> = { cobrado: "#16a34a", abono: "#2563eb", no_pago: "#dc2626", promesa: "#d97706" };
const CENTRO: [number, number] = [1.2136, -77.2811]; // centro por defecto: Pasto

function hace(fecha: string | null) {
  if (!fecha) return "sin señal hoy";
  const min = Math.round((Date.now() - Date.parse(fecha)) / 60_000);
  return min < 1 ? "hace menos de 1 min" : min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60} min`;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function Mapa() {
  return <Panel><MapaEnVivo /></Panel>;
}

function MapaEnVivo() {
  const { api } = useApi();
  const div = useRef<HTMLDivElement>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const mapa = useRef<Leaflet.Map | null>(null);
  const capaCobradores = useRef<Leaflet.LayerGroup | null>(null);
  const capaRuta = useRef<Leaflet.LayerGroup | null>(null);
  const [ultimas, setUltimas] = useState<Ultima[]>([]);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Crear el mapa una sola vez (Leaflet solo funciona en el navegador)
  useEffect(() => {
    let vivo = true;
    import("leaflet").then((mod) => {
      if (!vivo || !div.current || mapa.current) return;
      L.current = mod;
      const m = mod.map(div.current).setView(CENTRO, 12);
      mod.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      capaRuta.current = mod.layerGroup().addTo(m);
      capaCobradores.current = mod.layerGroup().addTo(m);
      mapa.current = m;
    });
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Posiciones cada 15 segundos y tareas cada minuto
  useEffect(() => {
    const cargar = () => api<Ultima[]>("/posiciones/ultimas").then(setUltimas).catch((e) => setError(e.message));
    const cargarTareas = () => api<Tarea[]>("/tareas/hoy").then(setTareas).catch(() => {});
    cargar();
    cargarTareas();
    const t1 = setInterval(cargar, 15_000);
    const t2 = setInterval(cargarTareas, 60_000);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [api]);

  // Marcadores de cobradores
  useEffect(() => {
    const mod = L.current;
    const capa = capaCobradores.current;
    if (!mod || !capa) return;
    capa.clearLayers();
    for (const u of ultimas) {
      if (u.lat == null || u.lon == null) continue;
      const viejo = !u.registrada_en || Date.now() - Date.parse(u.registrada_en) > 15 * 60_000;
      const corto = u.nombre.split(" ").filter((w) => !w.endsWith(".")).slice(0, 2).join(" ");
      const icono = mod.divIcon({
        className: "",
        iconSize: [0, 0],
        html: `<div style="display:inline-block;transform:translate(-50%,-50%);background:${viejo ? "#64748b" : "#1d4ed8"};color:white;border:2px solid white;border-radius:9999px;padding:2px 8px;font:600 12px sans-serif;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.4)">${esc(corto)}</div>`,
      });
      mod.marker([u.lat, u.lon], { icon: icono })
        .bindPopup(`<b>${esc(u.nombre)}</b><br>${hace(u.registrada_en)}<br>${u.visitadas} de ${u.tareas} visitas · ${pesos.format(u.recaudado)}`)
        .on("click", () => setElegido(u.cobrador_id))
        .addTo(capa);
    }
  }, [ultimas]);

  // Tareas y recorrido del cobrador elegido
  useEffect(() => {
    const mod = L.current;
    const capa = capaRuta.current;
    if (!mod || !capa) return;
    capa.clearLayers();
    if (!elegido) return;
    const suyas = tareas.filter((t) => t.cobrador_id === elegido && t.lat != null && t.lon != null);
    for (const t of suyas) {
      mod.circleMarker([t.lat!, t.lon!], { radius: 7, color: "white", weight: 2, fillColor: COLOR[t.estado] ?? "#94a3b8", fillOpacity: 1 })
        .bindPopup(`<b>${esc(t.cliente)}</b><br>${ESTADOS[t.estado] ?? t.estado} · ${t.valor_esperado ? pesos.format(t.valor_esperado) : ""}`)
        .addTo(capa);
    }
    api<Punto[]>(`/posiciones/recorrido?cobrador=${elegido}`).then((pts) => {
      if (pts.length > 1) mod.polyline(pts.map((p) => [p.lat, p.lon] as [number, number]), { color: "#1d4ed8", weight: 3, opacity: 0.6 }).addTo(capa);
    }).catch(() => {});
    if (suyas.length && mapa.current) mapa.current.fitBounds(mod.latLngBounds(suyas.map((t) => [t.lat!, t.lon!] as [number, number])).pad(0.2));
  }, [elegido, tareas, api]);

  return (
    <main className="flex w-full flex-1 flex-col gap-4 p-4 text-slate-900 sm:p-8 lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-2 lg:max-h-[calc(100vh-8rem)] lg:w-80">
        <h1 className="text-2xl font-semibold tracking-tight">Mapa en vivo</h1>
        <p className="text-sm text-slate-600">Se actualiza cada 15 segundos. Toca un cobrador para ver su recorrido y sus visitas.</p>
        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {ultimas.map((u) => (
          <button key={u.cobrador_id} onClick={() => {
            setElegido(u.cobrador_id);
            if (u.lat != null && u.lon != null) mapa.current?.setView([u.lat, u.lon], 14);
          }}
            className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm shadow-sm ${elegido === u.cobrador_id ? "border-blue-600 bg-blue-50 ring-2 ring-blue-600/20" : "border-slate-200 bg-white hover:border-slate-300"}`}>
            <span className="relative">
              <Avatar nombre={u.nombre} className="h-9 w-9 text-xs" />
              <span className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-2 ring-white ${enLinea(u.registrada_en) ? "bg-emerald-500" : "bg-slate-300"}`} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{u.nombre}</span>
              <span className="block text-xs text-slate-600">{hace(u.registrada_en)}{u.bateria != null ? ` · batería ${u.bateria}%` : ""}</span>
              <span className="mt-1.5 flex items-center gap-2">
                <Barra valor={u.tareas ? (u.visitadas / u.tareas) * 100 : 0} className="flex-1" />
                <span className="text-xs tabular-nums text-slate-600">{u.visitadas}/{u.tareas}</span>
              </span>
              <span className="mt-1 block text-xs font-medium text-emerald-700">{pesos.format(u.recaudado)}</span>
            </span>
          </button>
        ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
          {Object.entries(COLOR).map(([k, c]) => (
            <div key={k} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full" style={{ background: c }} />{ESTADOS[k]}</div>
          ))}
          <div className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full bg-slate-400" />Pendiente</div>
        </div>
      </aside>
      <div ref={div} className="min-h-[600px] flex-1 overflow-hidden rounded-xl border border-slate-200 shadow-sm" />
    </main>
  );
}
