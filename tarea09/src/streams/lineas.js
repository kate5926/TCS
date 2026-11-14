// Convierte trozos de texto (Buffer) en líneas (string), una por cada push.
// Entrada: bytes (writableObjectMode: false). Salida: objetos (readableObjectMode: true).

const { Transform } = require('stream');

function crearSeparadorDeLineas() {
  let pendiente = '';

  return new Transform({
    readableObjectMode: true,
    transform(trozo, _encoding, callback) {
      const texto = pendiente + trozo.toString('utf8');
      const lineas = texto.split(/\r?\n/);
      pendiente = lineas.pop(); // la última puede estar incompleta
      for (const linea of lineas) {
        if (linea.trim() !== '') this.push(linea);
      }
      callback();
    },
    flush(callback) {
      // Se llama al terminar la entrada: se envía lo que quedó pendiente.
      if (pendiente.trim() !== '') this.push(pendiente);
      callback();
    },
  });
}

module.exports = { crearSeparadorDeLineas };
