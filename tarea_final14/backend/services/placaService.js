const repo = require('../repositories/placaRepository');
const bloqueoService = require('./bloqueoService');
const { validarFormatoPlaca, normalizarPlaca } = require('./validacionesService');
const { errorNegocio, conControlDeDuplicado } = require('./errores');

// Validacion back-end: se repite aunque el front-end ya valide, porque una
// peticion HTTP puede llegar sin pasar por el formulario.
function validar({ placa, categoria }) {
  if (!placa || !categoria) throw errorNegocio(400, 'PLACA_REQUERIDA');
  if (!validarFormatoPlaca(placa)) throw errorNegocio(400, 'PLACA_INVALIDA');
  if (!['tracto', 'carreta'].includes(categoria)) throw errorNegocio(400, 'CATEGORIA_INVALIDA');
}

function prepararDatos({ placa, categoria }) {
  return { placa: normalizarPlaca(placa), categoria };
}

async function crear(data) {
  validar(data);
  const datos = prepararDatos(data);

  const placa = await conControlDeDuplicado(
    () => repo.crear(datos), 'PLACA_DUPLICADA', { placa: datos.placa },
  );
  return placa;
}

async function listar() {
  return repo.listar();
}

// El id debe ser un entero positivo; si no, el registro no puede existir.
function idValido(id) {
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero <= 0) throw errorNegocio(404, 'PLACA_NO_EXISTE', { id });
  return numero;
}

async function obtener(id) {
  const encontrado = await repo.buscarPorId(idValido(id));
  if (!encontrado) throw errorNegocio(404, 'PLACA_NO_EXISTE', { id });
  return encontrado;
}

// No se puede modificar un registro que otro usuario esta editando.
function verificarBloqueo(id, socketId) {
  if (bloqueoService.bloqueadoPorOtro('placas', Number(id), socketId)) {
    throw errorNegocio(423, 'REGISTRO_BLOQUEADO');
  }
}

async function actualizar(id, data, socketId) {
  idValido(id);
  verificarBloqueo(id, socketId);
  validar(data);
  const datos = prepararDatos(data);
  const existente = await repo.buscarPorId(id);
  if (!existente) throw errorNegocio(404, 'PLACA_NO_EXISTE', { id });

  await conControlDeDuplicado(
    () => repo.actualizar(id, datos), 'PLACA_DUPLICADA', { placa: datos.placa },
  );
  return repo.buscarPorId(id);
}

async function eliminar(id, socketId) {
  idValido(id);
  verificarBloqueo(id, socketId);
  const filas = await repo.eliminar(id);
  if (!filas) throw errorNegocio(404, 'PLACA_NO_EXISTE', { id });
}

module.exports = { crear, listar, obtener, actualizar, eliminar };
