import { registerRootComponent } from 'expo';

// La tarea de ubicación en segundo plano se registra antes de montar la app
import './src/gps';
import App from './App';

registerRootComponent(App);
