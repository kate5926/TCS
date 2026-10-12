/**
 * STATEFUL: usuarios en linea.
 * Guarda en la memoria del servidor las conexiones WebSocket abiertas, para
 * saber cuantas personas estan usando el sistema en este momento.
 * La respuesta de contar() depende de quien entro y salio antes.
 */
const conectados = new Set();

function registrarConexion(socketId) {
  conectados.add(socketId);
}

function registrarDesconexion(socketId) {
  conectados.delete(socketId);
}

function contar() {
  return conectados.size;
}

module.exports = { registrarConexion, registrarDesconexion, contar };
