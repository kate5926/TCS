import { reactive, computed } from 'vue';

// Sesion del usuario en el navegador: el JWT y los datos del usuario.
// El servidor NO guarda sesiones: cada peticion lleva el token y el
// servidor solo verifica su firma (autenticacion stateless).
const CLAVE = 'sesion';

function leerGuardada() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE));
    if (datos?.token && datos.expira > Date.now()) return datos;
  } catch {
    // Sin almacenamiento o dato corrupto: se empieza sin sesion.
  }
  return null;
}

const inicial = leerGuardada();

export const sesion = reactive({
  token: inicial?.token || null,
  usuario: inicial?.usuario || null, // { id, usuario, nombre, rol }
  expira: inicial?.expira || 0,      // fecha de expiracion del token (ms)
});

export const esAdmin = computed(() => sesion.usuario?.rol === 'admin');

export function autenticado() {
  return Boolean(sesion.token) && sesion.expira > Date.now();
}

export function guardarSesion({ token, usuario, expira }) {
  Object.assign(sesion, { token, usuario, expira });
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ token, usuario, expira }));
  } catch {
    // Sin almacenamiento: la sesion dura mientras la pestana este abierta.
  }
}

export function borrarSesion() {
  Object.assign(sesion, { token: null, usuario: null, expira: 0 });
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // nada que borrar
  }
}
