// Ejemplo 2: qué pasa si NO se activa objectMode.
// Por defecto un stream solo acepta Buffer, string o Uint8Array.

const { Readable, Writable } = require('stream');
const { pipeline } = require('stream/promises');

async function main() {
  console.log('== Ejemplo 2: comparación con y sin objectMode ==\n');

  // a) Sin objectMode: hacer push de un objeto provoca un error.
  //    El stream no lanza la excepción: la emite en el evento 'error'.
  const sinObjectMode = new Readable({ read() {} });
  const error = await new Promise((resolve) => {
    sinObjectMode.on('error', resolve);
    sinObjectMode.push({ placa: 'ABC-123' });
  });
  console.log('Sin objectMode ->', error.code);
  console.log('   ', error.message);
  console.log();

  // b) Con objectMode: el mismo objeto pasa sin problemas.
  const conObjectMode = new Readable({ objectMode: true, read() {} });
  conObjectMode.push({ placa: 'ABC-123' });
  conObjectMode.push(null); // null indica el fin del stream

  await pipeline(
    conObjectMode,
    new Writable({
      objectMode: true,
      write(obj, _enc, cb) {
        console.log('Con objectMode ->', obj);
        console.log();
        cb();
      },
    })
  );

  // c) highWaterMark: en modo objeto se mide en cantidad de objetos, no en bytes.
  const normal = new Readable({ read() {} });
  const deObjetos = new Readable({ objectMode: true, read() {} });
  console.log('highWaterMark sin objectMode:', normal.readableHighWaterMark, 'bytes');
  console.log('highWaterMark con objectMode:', deObjetos.readableHighWaterMark, 'objetos');
}

main();
