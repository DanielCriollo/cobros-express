import type { PropsMapa } from './tipos';

// Ícono numerado como HTML (sin imágenes, para que funcione igual en web y dentro del WebView)
export function iconoHtml(n: number | null, color: string, siguiente?: boolean) {
  const tam = siguiente ? 34 : 26;
  const borde = siguiente ? '3px solid #0f172a' : '2px solid white';
  const texto = n == null ? '✓' : String(n);
  return `<div style="width:${tam}px;height:${tam}px;border-radius:50%;background:${color};border:${borde};` +
    `box-shadow:0 1px 4px rgba(0,0,0,.35);color:white;font:700 ${siguiente ? 14 : 12}px system-ui,sans-serif;` +
    `display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%)">${texto}</div>`;
}

export const ICONO_YO = '<div style="width:18px;height:18px;border-radius:50%;background:#2563eb;border:3px solid white;' +
  'box-shadow:0 0 0 6px rgba(37,99,235,.25);transform:translate(-50%,-50%)"></div>';

/** Página completa con Leaflet para el WebView de Android. Los toques en un punto vuelven con postMessage. */
export function paginaMapa({ yo, puntos, trazo }: Omit<PropsMapa, 'onElegir'>) {
  const datos = JSON.stringify({ yo, puntos, trazo });
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#m{margin:0;height:100%;}</style></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const d=${datos};
// Copia en texto de iconoHtml: Hermes no conserva el código fuente de las funciones, así que no sirve toString()
function icono(n,color,sig){const t=sig?34:26;return '<div style="width:'+t+'px;height:'+t+'px;border-radius:50%;background:'+color+';border:'+(sig?'3px solid #0f172a':'2px solid white')+';box-shadow:0 1px 4px rgba(0,0,0,.35);color:white;font:700 '+(sig?14:12)+'px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%)">'+(n==null?'✓':n)+'</div>';}
const m=L.map('m',{zoomControl:false});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
const b=[];
if(d.trazo.length>1)L.polyline(d.trazo,{color:'#2563eb',weight:3,opacity:.7,dashArray:'6 6'}).addTo(m);
d.puntos.forEach(p=>{const k=L.marker([p.lat,p.lon],{icon:L.divIcon({html:icono(p.n,p.color,p.siguiente),className:'',iconSize:[0,0]}),zIndexOffset:p.siguiente?1000:p.n==null?-100:0}).addTo(m);
k.on('click',()=>window.ReactNativeWebView.postMessage(p.id));b.push([p.lat,p.lon]);});
if(d.yo){L.marker([d.yo.lat,d.yo.lon],{icon:L.divIcon({html:${JSON.stringify(ICONO_YO)},className:'',iconSize:[0,0]}),zIndexOffset:2000}).addTo(m);b.push([d.yo.lat,d.yo.lon]);}
if(b.length)m.fitBounds(b,{padding:[30,30]});else m.setView([1.2136,-77.2811],13);
</script></body></html>`;
}
