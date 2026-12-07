/**
 * STATEFUL 1: que registro esta editando cada usuario.
 * Se guarda en la memoria del servidor: modulo:id -> { socketId, usuario }.
 * El dueno del bloqueo es la conexion (socketId); el nombre del usuario
 * (tomado de su JWT) solo se usa para mostrar quien esta editando.
 */
const bloqueos = new Map();

const clave = (modulo, id) => `${modulo}:${id}`;

// Intenta reservar el registro. Falla si ya lo tiene otra conexion.
function bloquear(modulo, id, socketId, usuario = '') {
  const actual = bloqueos.get(clave(modulo, id));
  if (actual && actual.socketId !== socketId) return false;
  bloqueos.set(clave(modulo, id), { socketId, usuario });
  return true;
}

// Libera el registro, solo si lo tenia esa misma conexion.
function liberar(modulo, id, socketId) {
  if (bloqueos.get(clave(modulo, id))?.socketId === socketId) bloqueos.delete(clave(modulo, id));
}

// Cuando un usuario cierra la pagina se liberan todos sus registros.
function liberarTodos(socketId) {
  for (const [k, dueno] of bloqueos) {
    if (dueno.socketId === socketId) bloqueos.delete(k);
  }
}

// true si otra conexion (distinta de socketId) esta editando el registro.
function bloqueadoPorOtro(modulo, id, socketId) {
  const dueno = bloqueos.get(clave(modulo, id));
  return Boolean(dueno) && dueno.socketId !== socketId;
}

// Lista de bloqueos actuales, para enviarla a todos los navegadores.
function listar() {
  return [...bloqueos].map(([k, { socketId, usuario }]) => {
    const [modulo, id] = k.split(':');
    return { modulo, id: Number(id), socketId, usuario };
  });
}

module.exports = { bloquear, liberar, liberarTodos, bloqueadoPorOtro, listar };
