const repo = require('../repositories/conductorRepository');
const bloqueoService = require('./bloqueoService');
const { validarDNI, validarNombre, validarLicencia } = require('./validacionesService');
const { errorNegocio, conControlDeDuplicado } = require('./errores');

// Validacion back-end: se repite aunque el front-end ya valide, porque una
// peticion HTTP puede llegar sin pasar por el formulario.
function validar({ nombre, dni, numero_licencia }) {
  if (!nombre || !dni || !numero_licencia) throw errorNegocio(400, 'CONDUCTOR_REQUERIDO');
  if (!validarNombre(nombre)) throw errorNegocio(400, 'NOMBRE_INVALIDO');
  if (!validarDNI(dni)) throw errorNegocio(400, 'DNI_INVALIDO');
  if (!validarLicencia(numero_licencia)) throw errorNegocio(400, 'LICENCIA_INVALIDA');
}

function prepararDatos({ nombre, dni, numero_licencia }) {
  return {
    nombre: nombre.trim(),
    dni: dni.trim(),
    numero_licencia: numero_licencia.trim().toUpperCase(),
  };
}

async function crear(data) {
  validar(data);
  const datos = prepararDatos(data);

  const conductor = await conControlDeDuplicado(
    () => repo.crear(datos), 'DNI_DUPLICADO', { dni: datos.dni },
  );
  return conductor;
}

async function listar() {
  return repo.listar();
}

// El id debe ser un entero positivo; si no, el registro no puede existir.
function idValido(id) {
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero <= 0) throw errorNegocio(404, 'CONDUCTOR_NO_EXISTE', { id });
  return numero;
}

async function obtener(id) {
  const encontrado = await repo.buscarPorId(idValido(id));
  if (!encontrado) throw errorNegocio(404, 'CONDUCTOR_NO_EXISTE', { id });
  return encontrado;
}

// No se puede modificar un registro que otro usuario esta editando.
function verificarBloqueo(id, socketId) {
  if (bloqueoService.bloqueadoPorOtro('conductores', Number(id), socketId)) {
    throw errorNegocio(423, 'REGISTRO_BLOQUEADO');
  }
}

async function actualizar(id, data, socketId) {
  idValido(id);
  verificarBloqueo(id, socketId);
  validar(data);
  const datos = prepararDatos(data);
  const existente = await repo.buscarPorId(id);
  if (!existente) throw errorNegocio(404, 'CONDUCTOR_NO_EXISTE', { id });

  await conControlDeDuplicado(
    () => repo.actualizar(id, datos), 'DNI_DUPLICADO', { dni: datos.dni },
  );
  return repo.buscarPorId(id);
}

async function eliminar(id, socketId) {
  idValido(id);
  verificarBloqueo(id, socketId);
  const filas = await repo.eliminar(id);
  if (!filas) throw errorNegocio(404, 'CONDUCTOR_NO_EXISTE', { id });
}

module.exports = { crear, listar, obtener, actualizar, eliminar };
