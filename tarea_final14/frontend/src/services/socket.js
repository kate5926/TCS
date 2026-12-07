import { io } from 'socket.io-client';
import { onMounted, onUnmounted, reactive } from 'vue';
import { sesion } from './sesion';
import i18n from '../i18n';
import { URL_BACKEND } from './config';

// Una sola conexion WebSocket para toda la aplicacion, abierta con el
// backend (mismo puerto que la API REST). Ya no se conecta sola: se abre
// al iniciar sesion, porque el servidor exige el JWT para aceptarla.
export const socket = io(URL_BACKEND, {
  autoConnect: false,
  // Se evalua en cada conexion y reconexion: siempre envia el token vigente.
  auth: (cb) => cb({ token: sesion.token, idioma: i18n.global.locale.value }),
});

// Estado de la conexion compartido por toda la app (barra superior e inicio).
export const estadoConexion = reactive({
  conectado: false,
  usuarios: 0,          // ventanas conectadas
  nombresUsuarios: [],  // usuarios distintos conectados
  bloqueos: [],
});
socket.on('connect', () => { estadoConexion.conectado = true; });
socket.on('disconnect', () => { estadoConexion.conectado = false; });
socket.on('usuarios:conectados', ({ total, usuarios }) => {
  estadoConexion.usuarios = total;
  estadoConexion.nombresUsuarios = usuarios;
});

// Si el servidor rechaza el token, se avisa a auth.js para cerrar la sesion.
let alRechazarToken = () => {};
export function cuandoSeRechaceToken(fn) { alRechazarToken = fn; }
socket.on('connect_error', (err) => {
  if (err.data?.codigo?.startsWith('TOKEN_')) alRechazarToken(err.data.codigo);
});

export function conectarSocket() {
  if (!socket.connected) socket.connect();
}

export function desconectarSocket() {
  socket.disconnect();
  estadoConexion.bloqueos = [];
}

// Escucha un evento del servidor solo mientras el componente esta en
// pantalla, y deja de escucharlo al salir (para no duplicar avisos).
export function useTiempoReal(evento, alRecibir) {
  onMounted(() => socket.on(evento, alRecibir));
  onUnmounted(() => socket.off(evento, alRecibir));
}

// ---- Bloqueo de edicion (estado que guarda el servidor) ----
// Lista de registros que alguien esta editando: [{ modulo, id, socketId, usuario }].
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

function bloqueoDeOtro(modulo, id) {
  return estadoConexion.bloqueos.find(
    (b) => b.modulo === modulo && b.id === id && b.socketId !== socket.id,
  );
}

// true si OTRO usuario esta editando ese registro.
export function bloqueadoPorOtro(modulo, id) {
  return Boolean(bloqueoDeOtro(modulo, id));
}

// Nombre del usuario que esta editando el registro (o '' si nadie).
export function quienEdita(modulo, id) {
  return bloqueoDeOtro(modulo, id)?.usuario || '';
}
