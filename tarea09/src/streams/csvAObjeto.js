// Convierte cada línea CSV en un objeto usando la primera línea como cabecera.

const { Transform } = require('stream');

function crearCsvAObjeto() {
  let columnas = null;

  return new Transform({
    objectMode: true,
    transform(linea, _encoding, callback) {
      const valores = linea.split(',').map((v) => v.trim());
      if (!columnas) {
        columnas = valores; // primera línea = cabecera, no se envía
        return callback();
      }
      const registro = {};
      columnas.forEach((col, i) => {
        registro[col] = valores[i] ?? '';
      });
      callback(null, registro);
    },
  });
}

module.exports = { crearCsvAObjeto };
