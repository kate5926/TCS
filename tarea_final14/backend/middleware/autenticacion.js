const { verificarToken } = require('../services/authService');
const { errorNegocio } = require('../services/errores');
const responderError = require('../controllers/responderError');

// Protege una ruta: exige el header  Authorization: Bearer <token>.
// Si el token es valido, deja los datos del usuario en req.usuario.
function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  try {
    req.usuario = verificarToken(tipo === 'Bearer' ? token : null);
    next();
  } catch (e) {
    responderError(req, res, e);
  }
}

// Autorizacion por rol, leido del propio token (no se consulta la base de datos).
function autorizar(...roles) {
  return (req, res, next) => {
    if (roles.includes(req.usuario?.rol)) return next();
    responderError(req, res, errorNegocio(403, 'SIN_PERMISO'));
  };
}

module.exports = { autenticar, autorizar };
