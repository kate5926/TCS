const { traducir } = require('../i18n/mensajes');

// Respuesta de error comun a todos los controladores: devuelve el codigo
// (para programas) y el mensaje ya traducido al idioma del navegador.
function responderError(req, res, e) {
  const codigo = e.codigo || 'ERROR_INTERNO';
  if (!e.codigo) console.error(e);
  res.status(e.status || 500).json({
    codigo,
    error: traducir(req.idioma, codigo, e.params),
  });
}

module.exports = responderError;
