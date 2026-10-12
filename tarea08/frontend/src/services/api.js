import axios from 'axios';
import { socket } from './socket';
import i18n from '../i18n';

const api = axios.create({ baseURL: 'http://localhost:3000/api' });

// Se envia el id de la conexion WebSocket para que el servidor no le
// notifique a este mismo navegador los cambios que el hizo.
api.interceptors.request.use((config) => {
  if (socket.id) config.headers['x-socket-id'] = socket.id;
  // Idioma actual de la interfaz: el backend responde los errores en este idioma.
  config.headers['Accept-Language'] = i18n.global.locale.value;
  return config;
});

export default {
  listarPlacas: () => api.get('/placas'),
  crearPlaca: (data) => api.post('/placas', data),
  actualizarPlaca: (id, data) => api.put(`/placas/${id}`, data),
  eliminarPlaca: (id) => api.delete(`/placas/${id}`),

  listarConductores: () => api.get('/conductores'),
  crearConductor: (data) => api.post('/conductores', data),
  actualizarConductor: (id, data) => api.put(`/conductores/${id}`, data),
  eliminarConductor: (id) => api.delete(`/conductores/${id}`),
};
