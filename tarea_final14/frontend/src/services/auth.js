import api, { cuandoNoAutorizado } from './api';
import { conectarSocket, desconectarSocket, cuandoSeRechaceToken } from './socket';
import { sesion, autenticado, guardarSesion, borrarSesion } from './sesion';
import router from '../router';

// Cierra la sesion automaticamente cuando el token llega a su hora de expiracion.
let temporizador = null;
function programarExpiracion() {
  clearTimeout(temporizador);
  const restante = sesion.expira - Date.now();
  if (restante > 0) {
    temporizador = setTimeout(() => cerrarSesion('TOKEN_EXPIRADO'), Math.min(restante, 2 ** 31 - 1));
  }
}

function abrirSesion(datos) {
  guardarSesion(datos);
  conectarSocket();
  programarExpiracion();
}

// Llamadas asincronas: el componente espera (await) la respuesta del servidor.
export async function iniciarSesion(credenciales) {
  const { data } = await api.login(credenciales);
  abrirSesion(data);
  return data.usuario;
}

export async function registrarse(datos) {
  const { data } = await api.registro(datos);
  abrirSesion(data);
  return data.usuario;
}

// motivo: codigo del servidor (TOKEN_EXPIRADO, TOKEN_INVALIDO...) o vacio si
// el usuario presiono "Cerrar sesion".
export function cerrarSesion(motivo = '') {
  clearTimeout(temporizador);
  desconectarSocket();
  borrarSesion();
  const query = motivo ? { motivo } : {};
  if (router.currentRoute.value.name !== 'login') router.push({ name: 'login', query });
}

// Al recargar la pagina: si hay un token guardado y vigente, se reutiliza.
export function restaurarSesion() {
  if (autenticado()) {
    conectarSocket();
    programarExpiracion();
  } else {
    borrarSesion();
  }
}

cuandoNoAutorizado((codigo) => cerrarSesion(codigo));
cuandoSeRechaceToken((codigo) => cerrarSesion(codigo));
