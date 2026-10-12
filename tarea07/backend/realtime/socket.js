const { Server } = require('socket.io');

// Servidor de WebSockets (Socket.IO) que comparte el puerto 3000 con Express.
// Mantiene una conexion abierta con cada navegador para poder enviarle
// mensajes en el momento en que algo cambia, sin que el navegador pregunte.
let io = null;

function iniciarSocket(servidorHttp) {
  io = new Server(servidorHttp, { cors: { origin: '*' } });

  // Cada vez que alguien entra o sale, se avisa a todos cuantos hay.
  const avisarConectados = () => io.emit('usuarios:conectados', io.of('/').sockets.size);

  io.on('connection', (socket) => {
    avisarConectados();
    socket.on('disconnect', avisarConectados);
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
