// Android/iOS: Leaflet dentro de un WebView (no necesita llave de Google Maps).
import { WebView } from 'react-native-webview';
import { paginaMapa } from './html';
import type { PropsMapa } from './tipos';

export function Mapa({ onElegir, ...datos }: PropsMapa) {
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: paginaMapa(datos) }}
      onMessage={(ev) => onElegir(ev.nativeEvent.data)}
      style={{ flex: 1 }}
    />
  );
}
