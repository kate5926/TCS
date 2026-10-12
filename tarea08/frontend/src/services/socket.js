import { io } from 'socket.io-client';
import { onMounted, onUnmounted, reactive } from 'vue';

// Una sola conexion WebSocket para toda la aplicacion, abierta con el
// backend (mismo puerto que la API REST). Queda abierta mientras la
// pagina este abierta; si se corta, Socket.IO se reconecta solo.
export const socket = io('http://localhost:3000');

// Estado de la conexion compartido por toda la app (barra superior e inicio).
export const estadoConexion = reactive({ conectado: socket.connected, usuarios: 0, bloqueos: [] });
socket.on('connect', () => { estadoConexion.conectado = true; });
socket.on('disconnect', () => { estadoConexion.conectado = false; });
socket.on('usuarios:conectados', (n) => { estadoConexion.usuarios = n; });

// Escucha un evento del servidor solo mientras el componente esta en
// pantalla, y deja de escucharlo al salir (para no duplicar avisos).
export function useTiempoReal(evento, alRecibir) {
  onMounted(() => socket.on(evento, alRecibir));
  onUnmounted(() => socket.off(evento, alRecibir));
}

// ---- Bloqueo de edicion (estado que guarda el servidor) ----
// Lista de registros que alguien esta editando: [{ modulo, id, socketId }].
socket.on('edicion:bloqueos', (lista) => { estadoConexion.bloqueos = lista; });

// Pide al servidor reservar un registro para editarlo. Devuelve true si se pudo.
export async function bloquearEdicion(modulo, id) {
  try {
    const { ok } = await socket.timeout(3000).emitWithAck('edicion:bloquear', { modulo, id });
    return ok;
  } catch {
    // Sin conexion en tiempo real se permite editar (el backend vuelve a verificar).
    return true;
  }
}

export function liberarEdicion(modulo, id) {
  socket.emit('edicion:liberar', { modulo, id });
}

// true si OTRO usuario esta editando ese registro.
export function bloqueadoPorOtro(modulo, id) {
  return estadoConexion.bloqueos.some(
    (b) => b.modulo === modulo && b.id === id && b.socketId !== socket.id,
  );
}
