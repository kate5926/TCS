// Convierte objetos en texto JSON Lines (un JSON por línea) para escribirlo en un archivo.
// Entrada: objetos (writableObjectMode: true). Salida: texto (readableObjectMode: false).

const { Transform } = require('stream');

function crearConversorJsonLines() {
  return new Transform({
    writableObjectMode: true,
    transform(obj, _encoding, callback) {
      callback(null, JSON.stringify(obj) + '\n');
    },
  });
}

module.exports = { crearConversorJsonLines };
