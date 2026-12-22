"use client";

import { useEffect, useMemo, useState } from "react";
import { useApi } from "./panel";

export interface Pagina<T> { pagina: number; por_pagina: number; total_filas: number; filas: T[] }

/** Espera a que el usuario deje de escribir antes de buscar. */
export function useDemorado<T>(valor: T, ms = 350) {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}

/**
 * Carga una lista paginada del servidor. Cambiar cualquier filtro vuelve a la página 1.
 * `filtros` son los parámetros de la URL (los vacíos no se envían).
 */
export function useListado<R extends Pagina<unknown>>(ruta: string, filtros: Record<string, string>, refresco = 0) {
  const { api } = useApi();
  const [porPagina, setPorPagina] = useState(25);
  const clave = JSON.stringify(filtros);
  // La página vale solo para la combinación de filtros con la que se eligió
  const [elegida, setElegida] = useState({ clave: "", pagina: 1 });
  const pagina = elegida.clave === `${clave}|${porPagina}` ? elegida.pagina : 1;
  const setPagina = (p: number) => setElegida({ clave: `${clave}|${porPagina}`, pagina: p });
  const [resultado, setResultado] = useState<{ consulta: string; datos: R | null; error: string }>({ consulta: "", datos: null, error: "" });

  const consulta = useMemo(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(JSON.parse(clave) as Record<string, string>)) if (v) q.set(k, v);
    q.set("pagina", String(pagina));
    q.set("por_pagina", String(porPagina));
    return q.toString();
  }, [clave, pagina, porPagina]);

  const llave = `${ruta}?${consulta}#${refresco}`;
  useEffect(() => {
    let vigente = true;
    api<R>(`${ruta}?${consulta}`)
      .then((d) => vigente && setResultado({ consulta: llave, datos: d, error: "" }))
      .catch((e) => vigente && setResultado((r) => ({ ...r, consulta: llave, error: e.message })));
    return () => { vigente = false; };
  }, [api, ruta, consulta, llave]);

  // Mientras llega la página nueva se sigue mostrando la anterior, atenuada
  const cargando = resultado.consulta !== llave;
  return { datos: resultado.datos, cargando, error: resultado.error, pagina, setPagina, porPagina, setPorPagina };
}

/** Lista de cobradores para los filtros. */
export function useCobradores() {
  const { api } = useApi();
  const [lista, setLista] = useState<Array<{ id: string; nombre: string }>>([]);
  useEffect(() => {
    api<Array<{ id: string; nombre: string }>>("/cobradores").then(setLista).catch(() => {});
  }, [api]);
  return lista;
}
