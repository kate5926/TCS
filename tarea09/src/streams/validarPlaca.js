// Filtra objetos: solo deja pasar los registros válidos.
// Los inválidos se informan con el callback onRechazo y no se envían.

const { Transform } = require('stream');

const REGEX_PLACA = /^[A-Z0-9]{3}-\d{3}$/;

function crearValidadorDePlaca(onRechazo = () => {}) {
  return new Transform({
    objectMode: true,
    transform(registro, _encoding, callback) {
      const errores = [];
      if (!REGEX_PLACA.test(registro.placa)) errores.push('formato de placa inválido');
      if (!registro.conductor) errores.push('falta el conductor');

      if (errores.length > 0) {
        onRechazo(registro, errores);
        return callback(); // no se hace push: el objeto se descarta
      }
      callback(null, registro);
    },
  });
}

module.exports = { crearValidadorDePlaca, REGEX_PLACA };
