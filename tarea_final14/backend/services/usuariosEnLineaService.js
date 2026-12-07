/**
 * STATEFUL 2: usuarios en linea.
 * Guarda en la memoria del servidor las conexiones WebSocket abiertas y
 * el usuario (del JWT) de cada una: socketId -> usuario.
 */
const conectados = new Map();

function registrarConexion(socketId, usuario) {
  conectados.set(socketId, usuario);
}

function registrarDesconexion(socketId) {
  conectados.delete(socketId);
}

// Numero de conexiones abiertas (ventanas o pestanas).
function contar() {
  return conectados.size;
}

// Usuarios distintos conectados (uno puede tener varias ventanas).
function listarUsuarios() {
  return [...new Set(conectados.values())].sort();
}

module.exports = { registrarConexion, registrarDesconexion, contar, listarUsuarios };
