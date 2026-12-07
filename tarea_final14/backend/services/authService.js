const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const repo = require('../repositories/usuarioRepository');
const { secreto, expira } = require('../config/jwt');
const { validarUsuario, validarPassword, validarNombre } = require('./validacionesService');
const { errorNegocio, conControlDeDuplicado } = require('./errores');

const RONDAS_BCRYPT = 10;

// Datos del usuario que se pueden enviar al navegador (sin el hash).
function datosPublicos(u) {
  return { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol };
}

// Crea el JWT. El payload lleva lo necesario para identificar al usuario
// sin consultar la base de datos en cada peticion (el servidor no guarda sesiones).
function firmarToken(u) {
  return jwt.sign(
    { sub: String(u.id), usuario: u.usuario, nombre: u.nombre, rol: u.rol },
    secreto,
    { expiresIn: expira },
  );
}

// Respuesta comun de login y registro.
function respuestaSesion(u) {
  const token = firmarToken(u);
  const { exp } = jwt.decode(token);
  return { token, expira: exp * 1000, usuario: datosPublicos(u) };
}

// Validacion back-end del formulario de registro.
function validarRegistro({ usuario, nombre, password }) {
  if (!usuario || !nombre || !password) throw errorNegocio(400, 'REGISTRO_REQUERIDO');
  if (!validarUsuario(usuario)) throw errorNegocio(400, 'USUARIO_INVALIDO');
  if (!validarNombre(nombre)) throw errorNegocio(400, 'NOMBRE_INVALIDO');
  if (!validarPassword(password)) throw errorNegocio(400, 'PASSWORD_INVALIDO');
}

async function registrar(data, rol = 'operador') {
  validarRegistro(data);
  const usuario = data.usuario.trim().toLowerCase();
  const password_hash = await bcrypt.hash(data.password, RONDAS_BCRYPT);
  const creado = await conControlDeDuplicado(
    () => repo.crear({ usuario, nombre: data.nombre.trim(), password_hash, rol }),
    'USUARIO_DUPLICADO', { usuario },
  );
  return respuestaSesion(creado);
}

async function login({ usuario, password } = {}) {
  if (!usuario || !password) throw errorNegocio(400, 'LOGIN_REQUERIDO');
  const encontrado = await repo.buscarPorUsuario(usuario.trim().toLowerCase());
  // Mismo mensaje si no existe el usuario o si la contrasena esta mal,
  // para no revelar que nombres de usuario existen.
  const ok = encontrado && await bcrypt.compare(password, encontrado.password_hash);
  if (!ok) throw errorNegocio(401, 'CREDENCIALES_INVALIDAS');
  return respuestaSesion(encontrado);
}

async function perfil(id) {
  const u = await repo.buscarPorId(id);
  if (!u) throw errorNegocio(401, 'TOKEN_INVALIDO');
  return datosPublicos(u);
}

// Verifica la firma y la fecha de expiracion del token.
// Devuelve el payload o lanza un error de negocio 401.
function verificarToken(token) {
  if (!token) throw errorNegocio(401, 'TOKEN_REQUERIDO');
  try {
    return jwt.verify(token, secreto);
  } catch (e) {
    if (e.name === 'TokenExpiredError') throw errorNegocio(401, 'TOKEN_EXPIRADO');
    throw errorNegocio(401, 'TOKEN_INVALIDO');
  }
}

// Al iniciar el servidor: si no hay usuarios, se crea el administrador.
async function crearAdminInicial() {
  if (await repo.contar() > 0) return;
  const usuario = process.env.ADMIN_USUARIO || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'Admin1234';
  await registrar({ usuario, nombre: 'Administrador', password }, 'admin');
  console.log(`[JWT] Usuario administrador creado: ${usuario}`);
}

module.exports = { registrar, login, perfil, verificarToken, crearAdminInicial };
