"use client";

// Piezas visuales comunes del panel: íconos, tarjetas, indicadores, insignias, filtros y paginación.
import { ReactNode } from "react";

// ---------- íconos (trazos de 24x24, estilo lineal) ----------
const TRAZOS: Record<string, string> = {
  tablero: "M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z",
  ruta: "M9 20l-5.4-2.7A1 1 0 0 1 3 16.4V4.6a1 1 0 0 1 1.4-.9L9 6m0 14 6-3m-6 3V6m6 11 4.6 2.3a1 1 0 0 0 1.4-.9V7.6a1 1 0 0 0-.6-.9L15 4m0 13V4m0 0L9 6",
  mapa: "M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  caja: "M3 7h18v13H3zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M3 12h18M10 12v2h4v-2",
  cartera: "M4 4h16v16H4zM4 9h16M9 9v11",
  recibo: "M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4",
  equipo: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  salir: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  buscar: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  dinero: "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  check: "M20 6 9 17l-5-5",
  alerta: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  calendario: "M3 5h18v16H3zM16 3v4M8 3v4M3 10h18",
  cerrar: "M18 6 6 18M6 6l12 12",
  izq: "M15 18l-6-6 6-6",
  der: "M9 18l6-6-6-6",
  menu: "M3 6h18M3 12h18M3 18h18",
  telefono: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  senal: "M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16",
};

export function Icono({ nombre, className = "h-5 w-5" }: { nombre: keyof typeof TRAZOS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden>
      <path d={TRAZOS[nombre] ?? ""} />
    </svg>
  );
}

// ---------- formato ----------
export const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
/** $ 12,3 M / $ 850 mil: para indicadores grandes. */
export function pesosCortos(v: number) {
  if (Math.abs(v) >= 1_000_000) return `$ ${(v / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (Math.abs(v) >= 10_000) return `$ ${Math.round(v / 1000).toLocaleString("es-CO")} mil`;
  return pesos.format(v);
}
export const numero = (v: number) => v.toLocaleString("es-CO");
export const porcentaje = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export function fechaLarga(iso: string) {
  return mayus(new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" }));
}
export function fechaCorta(iso: string) {
  return mayus(new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" }).replace(".", ""));
}
export function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" });
}
export function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });
}
export { mayus };
export function hace(fecha: string | null) {
  if (!fecha) return "sin señal";
  const min = Math.round((Date.now() - Date.parse(fecha)) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.floor(min / 60)} h`;
  return `hace ${Math.floor(min / 1440)} d`;
}
export function iniciales(nombre: string) {
  return nombre.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

// ---------- estados ----------
export const ESTADOS: Record<string, string> = {
  pendiente: "Pendiente", en_camino: "En camino", cobrado: "Cobrado", abono: "Abono",
  no_pago: "No pagó", promesa: "Promesa", cancelada: "Cancelada",
};
const TONO_ESTADO: Record<string, Tono> = {
  cobrado: "verde", abono: "azul", no_pago: "rojo", promesa: "ambar", pendiente: "gris", en_camino: "violeta",
  activa: "verde", en_mora: "rojo", pagada: "azul", castigada: "gris", anulada: "gris", valido: "verde", anulado: "rojo",
  pagada_cuota: "verde", parcial: "ambar", vencida: "rojo",
};
export const ESTADOS_CUENTA: Record<string, string> = {
  activa: "Al día", en_mora: "En mora", pagada: "Pagada", castigada: "Castigada", anulada: "Anulada",
};
export const RESULTADOS: Record<string, string> = {
  pago_completo: "Pagó la cuota", abono: "Abonó", no_estaba: "No estaba", promete_pagar: "Promete pagar",
  no_tiene_dinero: "No tiene dinero", cambio_direccion: "Cambió de dirección",
};

type Tono = "verde" | "azul" | "rojo" | "ambar" | "gris" | "violeta";
const TONOS: Record<Tono, string> = {
  verde: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  azul: "bg-blue-50 text-blue-700 ring-blue-600/20",
  rojo: "bg-red-50 text-red-700 ring-red-600/20",
  ambar: "bg-amber-50 text-amber-800 ring-amber-600/20",
  gris: "bg-slate-100 text-slate-700 ring-slate-500/20",
  violeta: "bg-violet-50 text-violet-700 ring-violet-600/20",
};

export function Insignia({ children, tono = "gris" }: { children: ReactNode; tono?: Tono }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONOS[tono]}`}>
      {children}
    </span>
  );
}
export function InsigniaEstado({ estado, texto }: { estado: string; texto?: string }) {
  return <Insignia tono={TONO_ESTADO[estado] ?? "gris"}>{texto ?? ESTADOS[estado] ?? ESTADOS_CUENTA[estado] ?? estado}</Insignia>;
}

// ---------- estructura ----------
export function Encabezado({ titulo, subtitulo, acciones }: { titulo: string; subtitulo?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-600">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function Tarjeta({ titulo, accion, children, className = "", sinRelleno }: {
  titulo?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string; sinRelleno?: boolean;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {titulo && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
          {accion}
        </div>
      )}
      <div className={sinRelleno ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Kpi({ etiqueta, valor, detalle, icono, avance, tono = "azul" }: {
  etiqueta: string; valor: ReactNode; detalle?: ReactNode; icono: string; avance?: number; tono?: "azul" | "verde" | "rojo" | "ambar";
}) {
  const color = { azul: "bg-blue-600", verde: "bg-emerald-600", rojo: "bg-red-600", ambar: "bg-amber-500" }[tono];
  const fondo = { azul: "bg-blue-50 text-blue-700", verde: "bg-emerald-50 text-emerald-700", rojo: "bg-red-50 text-red-700", ambar: "bg-amber-50 text-amber-700" }[tono];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-600">{etiqueta}</p>
          <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight text-slate-900">{valor}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${fondo}`}><Icono nombre={icono} /></span>
      </div>
      {avance != null && <Barra valor={avance} color={color} className="mt-4" />}
      {detalle && <p className="mt-2 text-xs text-slate-600">{detalle}</p>}
    </div>
  );
}

export function Barra({ valor, color = "bg-blue-600", className = "" }: { valor: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </div>
  );
}

export function Avatar({ nombre, className = "h-8 w-8 text-xs" }: { nombre: string; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-slate-200 font-semibold text-slate-700 ${className}`}>
      {iniciales(nombre)}
    </span>
  );
}

// ---------- controles ----------
export const estiloCampo =
  "h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

export function Buscador({ valor, onCambio, placeholder }: { valor: string; onCambio: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <Icono nombre="buscar" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
      <input value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder}
        className={`${estiloCampo} w-72 max-w-full pl-9`} />
    </label>
  );
}

export function Selector({ valor, onCambio, opciones, todos }: {
  valor: string; onCambio: (v: string) => void; opciones: Array<[string, string]>; todos?: string;
}) {
  return (
    <select value={valor} onChange={(e) => onCambio(e.target.value)} className={estiloCampo}>
      {todos && <option value="">{todos}</option>}
      {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

export function Pestanas({ valor, onCambio, opciones }: {
  valor: string; onCambio: (v: string) => void; opciones: Array<[string, string, number?]>;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
      {opciones.map(([v, t, n]) => (
        <button key={v} onClick={() => onCambio(v)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${valor === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
          {t}{n != null && <span className="ml-1.5 text-xs text-slate-500">{numero(n)}</span>}
        </button>
      ))}
    </div>
  );
}

export function Boton({ children, onClick, variante = "primario", disabled, tipo = "button", className = "" }: {
  children: ReactNode; onClick?: () => void; variante?: "primario" | "secundario" | "peligro"; disabled?: boolean;
  tipo?: "button" | "submit"; className?: string;
}) {
  const estilos = {
    primario: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
    secundario: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 shadow-sm",
    peligro: "bg-red-600 text-white hover:bg-red-700 shadow-sm",
  }[variante];
  return (
    <button type={tipo} onClick={onClick} disabled={disabled}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium disabled:opacity-50 ${estilos} ${className}`}>
      {children}
    </button>
  );
}

// ---------- tabla paginada ----------
export interface Columna<T> {
  titulo: string;
  celda: (fila: T) => ReactNode;
  clase?: string;
  derecha?: boolean;
}

export function Tabla<T>({ columnas, filas, clave, onFila, cargando, vacio = "No hay registros con estos filtros." }: {
  columnas: Columna<T>[]; filas: T[] | null; clave: (f: T) => string; onFila?: (f: T) => void; cargando?: boolean; vacio?: string;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
            {columnas.map((c) => (
              <th key={c.titulo} className={`whitespace-nowrap px-4 py-3 ${c.derecha ? "text-right" : ""} ${c.clase ?? ""}`}>{c.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-800">
          {filas?.map((f) => (
            <tr key={clave(f)} onClick={onFila ? () => onFila(f) : undefined}
              className={`${onFila ? "cursor-pointer" : ""} hover:bg-slate-50`}>
              {columnas.map((c) => (
                <td key={c.titulo} className={`px-4 py-3 align-middle ${c.derecha ? "text-right tabular-nums" : ""} ${c.clase ?? ""}`}>{c.celda(f)}</td>
              ))}
            </tr>
          ))}
          {filas && filas.length === 0 && (
            <tr><td colSpan={columnas.length} className="px-4 py-12 text-center text-slate-500">{vacio}</td></tr>
          )}
          {!filas && Array.from({ length: 8 }).map((_, i) => (
            <tr key={i}>{columnas.map((c) => <td key={c.titulo} className="px-4 py-3.5"><div className="h-3 animate-pulse rounded bg-slate-100" /></td>)}</tr>
          ))}
        </tbody>
      </table>
      {cargando && filas && <div className="absolute inset-0 bg-white/40" />}
    </div>
  );
}

export function Paginacion({ pagina, porPagina, total, onPagina, onPorPagina }: {
  pagina: number; porPagina: number; total: number; onPagina: (p: number) => void; onPorPagina?: (n: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);
  // Ventana de números: primera, última y dos alrededor de la actual
  const nums = [...new Set([1, paginas, pagina - 1, pagina, pagina + 1].filter((n) => n >= 1 && n <= paginas))].sort((a, b) => a - b);
  const boton = "grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
      <div className="flex items-center gap-3">
        <span>Mostrando <b className="text-slate-900">{numero(desde)}–{numero(hasta)}</b> de <b className="text-slate-900">{numero(total)}</b></span>
        {onPorPagina && (
          <select value={porPagina} onChange={(e) => onPorPagina(Number(e.target.value))}
            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-800">
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} por página</option>)}
          </select>
        )}
      </div>
      <nav className="flex items-center gap-1">
        <button className={`${boton} hover:bg-slate-100 disabled:opacity-40`} disabled={pagina <= 1} onClick={() => onPagina(pagina - 1)} aria-label="Anterior">
          <Icono nombre="izq" className="h-4 w-4" />
        </button>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
            <button onClick={() => onPagina(n)}
              className={`${boton} ${n === pagina ? "bg-blue-600 font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>{n}</button>
          </span>
        ))}
        <button className={`${boton} hover:bg-slate-100 disabled:opacity-40`} disabled={pagina >= paginas} onClick={() => onPagina(pagina + 1)} aria-label="Siguiente">
          <Icono nombre="der" className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}

/** Panel lateral deslizante para fichas de detalle. */
export function Cajon({ abierto, onCerrar, titulo, children }: { abierto: boolean; onCerrar: () => void; titulo: ReactNode; children: ReactNode }) {
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex justify-end">
      <div className="absolute inset-0 bg-slate-900/30" onClick={onCerrar} />
      <aside className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0 text-slate-900">{titulo}</div>
          <button onClick={onCerrar} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
            <Icono nombre="cerrar" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}
