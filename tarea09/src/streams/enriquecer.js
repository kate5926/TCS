// Agrega campos calculados a cada objeto.

const { Transform } = require('stream');

function crearEnriquecedor(anioActual = new Date().getFullYear()) {
  return new Transform({
    objectMode: true,
    transform(registro, _encoding, callback) {
      const anio = Number(registro.anio);
      const antiguedad = anioActual - anio;
      callback(null, {
        ...registro,
        anio,
        antiguedad,
        revisionTecnica: antiguedad >= 3 ? 'obligatoria' : 'no requerida',
      });
    },
  });
}

module.exports = { crearEnriquecedor };
