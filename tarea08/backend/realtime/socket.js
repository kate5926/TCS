const { Server } = require('socket.io');
const bloqueoService = require('../services/bloqueoService');
const usuariosEnLinea = require('../services/usuariosEnLineaService');

// Servidor de WebSockets (Socket.IO) que comparte el puerto 3000 con Express.
// Mantiene una conexion abierta con cada navegador para poder enviarle
// mensajes en el momento en que algo cambia, sin que el navegador pregunte.
let io = null;

const MODULOS = ['placas', 'conductores'];

function iniciarSocket(servidorHttp) {
  io = new Server(servidorHttp, { cors: { origin: '*' } });

  // Cada vez que alguien entra o sale, se avisa a todos cuantos hay.
  const avisarConectados = () => io.emit('usuarios:conectados', usuariosEnLinea.contar());
  // Cada vez que cambia un bloqueo, todos reciben la lista actualizada.
  const avisarBloqueos = () => io.emit('edicion:bloqueos', bloqueoService.listar());

  io.on('connection', (socket) => {
    usuariosEnLinea.registrarConexion(socket.id);
    avisarConectados();
    socket.emit('edicion:bloqueos', bloqueoService.listar());

    // El navegador pide editar un registro; se le responde si pudo o no.
    socket.on('edicion:bloquear', ({ modulo, id } = {}, responder) => {
      if (!MODULOS.includes(modulo) || typeof responder !== 'function') return;
      const ok = bloqueoService.bloquear(modulo, Number(id), socket.id);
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
