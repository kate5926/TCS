import { io } from 'socket.io-client';
import { onMounted, onUnmounted } from 'vue';

// Una sola conexion WebSocket para toda la aplicacion, abierta con el
// backend (mismo puerto que la API REST). Queda abierta mientras la
// pagina este abierta; si se corta, Socket.IO se reconecta solo.
export const socket = io('http://localhost:3000');

// Escucha un evento del servidor solo mientras el componente esta en
// pantalla, y deja de escucharlo al salir (para no duplicar avisos).
export function useTiempoReal(evento, alRecibir) {
  onMounted(() => socket.on(evento, alRecibir));
  onUnmounted(() => socket.off(evento, alRecibir));
}
