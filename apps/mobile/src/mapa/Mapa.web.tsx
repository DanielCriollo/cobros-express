// Navegador: Leaflet directo sobre un div.
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { ICONO_YO, iconoHtml } from './html';
import type { PropsMapa } from './tipos';

export function Mapa({ yo, puntos, trazo, onElegir }: PropsMapa) {
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capa = useRef<L.LayerGroup | null>(null);
  const encuadrado = useRef(false);
  const elegir = useRef(onElegir);
  elegir.current = onElegir;

  useEffect(() => {
    if (!div.current || mapa.current) return;
    mapa.current = L.map(div.current, { zoomControl: false }).setView([1.2136, -77.2811], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa.current);
    capa.current = L.layerGroup().addTo(mapa.current);
    return () => { mapa.current?.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    const c = capa.current;
    if (!m || !c) return;
    c.clearLayers();
    const limites: Array<[number, number]> = [];
    if (trazo.length > 1) L.polyline(trazo, { color: '#2563eb', weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(c);
    for (const p of puntos) {
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({ html: iconoHtml(p.n, p.color, p.siguiente), className: '', iconSize: [0, 0] }),
        zIndexOffset: p.siguiente ? 1000 : p.n == null ? -100 : 0,
      }).on('click', () => elegir.current(p.id)).addTo(c);
      limites.push([p.lat, p.lon]);
    }
    if (yo) {
      L.marker([yo.lat, yo.lon], { icon: L.divIcon({ html: ICONO_YO, className: '', iconSize: [0, 0] }), zIndexOffset: 2000 }).addTo(c);
      limites.push([yo.lat, yo.lon]);
    }
    // Encuadra solo la primera vez para no mover el mapa mientras el cobrador lo está mirando
    if (limites.length && !encuadrado.current) {
      m.fitBounds(limites, { padding: [30, 30] });
      encuadrado.current = true;
    }
    setTimeout(() => m.invalidateSize(), 50);
  }, [yo, puntos, trazo]);

  return <div ref={div} style={{ flex: 1, width: '100%', height: '100%', minHeight: 200 }} />;
}
