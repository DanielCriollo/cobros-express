export interface PuntoMapa {
  id: string;
  lat: number;
  lon: number;
  /** Número en el orden sugerido; null si ya fue visitado. */
  n: number | null;
  titulo: string;
  detalle: string;
  color: string;
  siguiente?: boolean;
}

export interface PropsMapa {
  yo: { lat: number; lon: number } | null;
  puntos: PuntoMapa[];
  /** Trazo del recorrido sugerido (posición del cobrador + pendientes en orden). */
  trazo: Array<[number, number]>;
  onElegir: (id: string) => void;
}
