// Error de negocio con codigo traducible. Los servicios no escriben el
// mensaje: solo indican QUE paso (codigo) y los datos para el texto (params).
function errorNegocio(status, codigo, params = {}) {
  const err = new Error(codigo);
  err.status = status;
  err.codigo = codigo;
  err.params = params;
  return err;
}

// Convierte el error de "valor repetido" de PostgreSQL (columna unique)
// en un error de negocio 409 con un codigo claro.
async function conControlDeDuplicado(operacion, codigo, params) {
  try {
    return await operacion();
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') throw errorNegocio(409, codigo, params);
    throw e;
  }
}

module.exports = { errorNegocio, conControlDeDuplicado };
