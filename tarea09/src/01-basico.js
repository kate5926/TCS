// Ejemplo 1: el stream de objetos más sencillo posible.
// Un Readable produce objetos, un Transform los modifica y un Writable los recibe.

const { Readable, Transform, Writable } = require('stream');
const { pipeline } = require('stream/promises');

// 1) Fuente: Readable en modo objeto.
//    Readable.from() ya crea el stream con objectMode: true.
const conductores = [
  { nombre: 'Juan Perez', edad: 34 },
  { nombre: 'Maria Lopez', edad: 17 },
  { nombre: 'Carlos Ramos', edad: 45 },
];
const fuente = Readable.from(conductores);

// 2) Transformación: recibe un objeto y entrega otro objeto.
const agregarEstado = new Transform({
  objectMode: true,
  transform(conductor, _encoding, callback) {
    const resultado = { ...conductor, puedeManejar: conductor.edad >= 18 };
    callback(null, resultado); // equivale a this.push(resultado); callback();
  },
});

// 3) Destino: Writable en modo objeto.
const mostrar = new Writable({
  objectMode: true,
  write(conductor, _encoding, callback) {
    console.log('Recibido:', conductor);
    callback();
  },
});

async function main() {
  console.log('== Ejemplo 1: Readable -> Transform -> Writable en modo objeto ==\n');
  await pipeline(fuente, agregarEstado, mostrar);
  console.log('\nPipeline terminado.');
}

main().catch((err) => {
  console.error('Error en el pipeline:', err.message);
  process.exitCode = 1;
});
