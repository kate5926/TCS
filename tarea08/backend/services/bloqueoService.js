/**
 * STATEFUL: bloqueo de edicion.
 * Guarda en la memoria del servidor que registro esta editando cada usuario,
 * para que dos personas no modifiquen la misma placa o conductor a la vez
 * (si no, se pierden los cambios del primero que guardo).
 *
 * clave = 'placas:5' o 'conductores:2'  ->  socketId del usuario que edita
 */
const bloqueos = new Map();

const clave = (modulo, id) => `${modulo}:${id}`;

// Intenta reservar el registro para un usuario. Falla si ya lo tiene otro.
function bloquear(modulo, id, socketId) {
  const actual = bloqueos.get(clave(modulo, id));
  if (actual && actual !== socketId) return false;
  bloqueos.set(clave(modulo, id), socketId);
  return true;
}

// Libera el registro, solo si lo tenia ese mismo usuario.
function liberar(modulo, id, socketId) {
  if (bloqueos.get(clave(modulo, id)) === socketId) bloqueos.delete(clave(modulo, id));
}

// Cuando un usuario cierra la pagina se liberan todos sus registros.
function liberarTodos(socketId) {
  for (const [k, dueno] of bloqueos) {
    if (dueno === socketId) bloqueos.delete(k);
  }
}

// true si otro usuario (distinto de socketId) esta editando el registro.
function bloqueadoPorOtro(modulo, id, socketId) {
  const dueno = bloqueos.get(clave(modulo, id));
  return Boolean(dueno) && dueno !== socketId;
}

// Lista de bloqueos actuales, para enviarla a todos los navegadores.
function listar() {
  return [...bloqueos].map(([k, socketId]) => {
    const [modulo, id] = k.split(':');
    return { modulo, id: Number(id), socketId };
  });
}

module.exports = { bloquear, liberar, liberarTodos, bloqueadoPorOtro, listar };
