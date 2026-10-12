const { IDIOMAS } = require('../i18n/mensajes');

// Lee el header Accept-Language (ej. "en", "pt-BR,pt;q=0.9") y deja el
// idioma en req.idioma para que el controlador responda en ese idioma.
function detectarIdioma(req, res, next) {
  const cabecera = req.headers['accept-language'] || '';
  const preferidos = cabecera.split(',').map((parte) => parte.trim().slice(0, 2).toLowerCase());
  req.idioma = preferidos.find((lang) => IDIOMAS.includes(lang)) || 'es';
  next();
}

module.exports = detectarIdioma;
