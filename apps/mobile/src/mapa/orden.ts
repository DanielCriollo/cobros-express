// Orden sugerido de visitas: empieza por el punto más cercano al cobrador y sigue siempre al más cercano,
// luego mejora el recorrido con 2-opt (deshace cruces). Distancias en línea recta: sirve para decidir el orden,
// no para calcular tiempos de calle.

export interface Punto { lat: number; lon: number }

/** Distancia en metros entre dos puntos (fórmula del haversine). */
export function distancia(a: Punto, b: Punto): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function textoDistancia(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km`;
}

/** Devuelve los puntos en el orden sugerido. Sin origen, arranca por el primero de la lista. */
export function ordenSugerido<T extends Punto>(origen: Punto | null, puntos: T[]): T[] {
  if (puntos.length <= 1) return [...puntos];
  const quedan = [...puntos];
  const ruta: T[] = [];
  let actual: Punto = origen ?? quedan[0];
  while (quedan.length) {
    let mejor = 0;
    for (let i = 1; i < quedan.length; i++) if (distancia(actual, quedan[i]) < distancia(actual, quedan[mejor])) mejor = i;
    actual = quedan.splice(mejor, 1)[0];
    ruta.push(actual as T);
  }
  // 2-opt sobre el camino abierto que sale del origen
  const nodos: Punto[] = origen ? [origen, ...ruta] : ruta;
  const d = (i: number, j: number) => distancia(nodos[i], nodos[j]);
  let mejoro = true;
  for (let vuelta = 0; mejoro && vuelta < 50; vuelta++) {
    mejoro = false;
    for (let i = origen ? 0 : 0; i < nodos.length - 2; i++) {
      for (let j = i + 2; j < nodos.length; j++) {
        const despues = j + 1 < nodos.length ? d(j, j + 1) : 0;
        const nuevoDespues = j + 1 < nodos.length ? d(i + 1, j + 1) : 0;
        if (d(i, j) + nuevoDespues < d(i, i + 1) + despues - 1) {
          const tramo = nodos.slice(i + 1, j + 1).reverse();
          nodos.splice(i + 1, tramo.length, ...tramo);
          mejoro = true;
        }
      }
    }
  }
  return (origen ? nodos.slice(1) : nodos) as T[];
}

/** Largo total del recorrido en metros, saliendo del origen si lo hay. */
export function largo(origen: Punto | null, ruta: Punto[]) {
  let total = 0;
  let prev = origen ?? ruta[0];
  for (const p of ruta) { total += distancia(prev, p); prev = p; }
  return total;
}
