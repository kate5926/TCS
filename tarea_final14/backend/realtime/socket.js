const { Server } = require('socket.io');
const bloqueoService = require('../services/bloqueoService');
const usuariosEnLinea = require('../services/usuariosEnLineaService');
const { verificarToken } = require('../services/authService');
const { traducir } = require('../i18n/mensajes');

// Servidor de WebSockets (Socket.IO) que comparte el puerto 3000 con Express.
// Mantiene una conexion abierta con cada navegador para poder enviarle
// mensajes en el momento en que algo cambia, sin que el navegador pregunte.
let io = null;

const MODULOS = ['placas', 'conductores'];

function iniciarSocket(servidorHttp) {
  io = new Server(servidorHttp, { cors: { origin: '*' } });

  // JWT tambien en los WebSockets: el navegador envia su token al conectarse
  // (socket.auth.token). Sin un token valido la conexion se rechaza.
  io.use((socket, next) => {
    const { token, idioma } = socket.handshake.auth || {};
    try {
      socket.data.usuario = verificarToken(token);
      next();
    } catch (e) {
      const err = new Error(traducir(idioma, e.codigo));
      err.data = { codigo: e.codigo };
      next(err);
    }
  });

  // Cada vez que alguien entra o sale, se avisa a todos cuantos hay.
  const avisarConectados = () => io.emit('usuarios:conectados', {
    total: usuariosEnLinea.contar(),
    usuarios: usuariosEnLinea.listarUsuarios(),
  });
  // Cada vez que cambia un bloqueo, todos reciben la lista actualizada.
  const avisarBloqueos = () => io.emit('edicion:bloqueos', bloqueoService.listar());

  io.on('connection', (socket) => {
    const { usuario } = socket.data.usuario;
    usuariosEnLinea.registrarConexion(socket.id, usuario);
    avisarConectados();
    socket.emit('edicion:bloqueos', bloqueoService.listar());

    // El navegador pide editar un registro; se le responde si pudo o no.
    socket.on('edicion:bloquear', ({ modulo, id } = {}, responder) => {
      if (!MODULOS.includes(modulo) || typeof responder !== 'function') return;
      const ok = bloqueoService.bloquear(modulo, Number(id), socket.id, usuario);
      responder({ ok });
      if (ok) avisarBloqueos();
    });

    // El navegador termino de editar (guardo o cancelo).
    socket.on('edicion:liberar', ({ modulo, id } = {}) => {
      bloqueoService.liberar(modulo, Number(id), socket.id);
      avisarBloqueos();
    });

    // Si cierra la pagina, se liberan sus registros.
    socket.on('disconnect', () => {
      usuariosEnLinea.registrarDesconexion(socket.id);
      bloqueoService.liberarTodos(socket.id);
      avisarBloqueos();
      avisarConectados();
    });
  });

  return io;
}

// Avisa a todos los navegadores que cambio una placa o un conductor.
// - evento: 'placas:cambio' o 'conductores:cambio'
// - accion: 'creado', 'actualizado' o 'eliminado'
// - socketOrigen: id del navegador que hizo el cambio; a ese no se le avisa,
//   porque ya actualizo su propia tabla.
function notificarCambio(evento, accion, dato, socketOrigen) {
  if (!io) return;
  const mensaje = { accion, dato };
  if (socketOrigen) io.except(socketOrigen).emit(evento, mensaje);
  else io.emit(evento, mensaje);
}

module.exports = { iniciarSocket, notificarCambio };
