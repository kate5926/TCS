import axios from 'axios';
import { socket } from './socket';
import { sesion } from './sesion';
import i18n from '../i18n';
import { URL_BACKEND } from './config';

// Cliente de los servicios REST del backend.
const api = axios.create({ baseURL: `${URL_BACKEND}/api`, timeout: 15000 });

api.interceptors.request.use((config) => {
  // JWT: se envia en cada peticion en el header Authorization.
  if (sesion.token) config.headers.Authorization = `Bearer ${sesion.token}`;
  // Id de la conexion WebSocket, para que el servidor no le notifique a este
  // mismo navegador los cambios que el hizo.
  if (socket.id) config.headers['x-socket-id'] = socket.id;
  // Idioma actual de la interfaz: el backend responde los errores en este idioma.
  config.headers['Accept-Language'] = i18n.global.locale.value;
  return config;
});

// Si el servidor responde 401 (token vencido o invalido) se cierra la sesion.
// La accion la registra auth.js, para no crear una dependencia circular.
let alNoAutorizado = () => {};
export function cuandoNoAutorizado(fn) { alNoAutorizado = fn; }

api.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    const codigo = error.response?.data?.codigo;
    if (error.response?.status === 401 && codigo?.startsWith('TOKEN_')) alNoAutorizado(codigo);
    return Promise.reject(error);
  },
);

// Mensaje de error para mostrar: el del servidor (ya traducido) o uno generico.
export function mensajeError(error, claveGenerica) {
  return error.response?.data?.error || i18n.global.t(claveGenerica);
}

export default {
  // Autenticacion (publicas)
  login: (datos) => api.post('/auth/login', datos),
  registro: (datos) => api.post('/auth/registro', datos),
  perfil: () => api.get('/auth/perfil'),

  // Recurso /placas (protegido con JWT)
  listarPlacas: () => api.get('/placas'),
  obtenerPlaca: (id) => api.get(`/placas/${id}`),
  crearPlaca: (data, opciones) => api.post('/placas', data, opciones),
  actualizarPlaca: (id, data) => api.put(`/placas/${id}`, data),
  eliminarPlaca: (id) => api.delete(`/placas/${id}`),

  // Recurso /conductores (protegido con JWT)
  listarConductores: () => api.get('/conductores'),
  obtenerConductor: (id) => api.get(`/conductores/${id}`),
  crearConductor: (data) => api.post('/conductores', data),
  actualizarConductor: (id, data) => api.put(`/conductores/${id}`, data),
  eliminarConductor: (id) => api.delete(`/conductores/${id}`),
};
