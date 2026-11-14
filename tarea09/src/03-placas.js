// Ejemplo 3: pipeline completo con streams de objetos.
// Lee un CSV de placas, lo convierte en objetos, valida, enriquece,
// muestra cada registro y guarda el resultado en un archivo JSON Lines.

const fs = require('fs');
const path = require('path');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');

const { crearSeparadorDeLineas } = require('./streams/lineas');
const { crearCsvAObjeto } = require('./streams/csvAObjeto');
const { crearValidadorDePlaca } = require('./streams/validarPlaca');
const { crearEnriquecedor } = require('./streams/enriquecer');
const { crearConversorJsonLines } = require('./streams/aJsonLines');

const ENTRADA = path.join(__dirname, '..', 'datos', 'placas.csv');
const SALIDA = path.join(__dirname, '..', 'salida', 'placas-validas.jsonl');

const resumen = { validas: 0, rechazadas: 0 };

// Stream intermedio que solo muestra el objeto y lo deja pasar.
const mostrarEnConsola = new Transform({
  objectMode: true,
  transform(registro, _enc, callback) {
    resumen.validas++;
    console.log(
      `  OK  ${registro.placa.padEnd(8)} ${registro.conductor.padEnd(13)} ` +
        `${registro.marca.padEnd(10)} ${registro.anio}  ` +
        `antigüedad: ${String(registro.antiguedad).padStart(2)} años  revisión: ${registro.revisionTecnica}`
    );
    callback(null, registro);
  },
});

function alRechazar(registro, errores) {
  resumen.rechazadas++;
  console.log(`  NO  ${String(registro.placa).padEnd(8)} -> ${errores.join(', ')}`);
}

async function main() {
  fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
  console.log('== Ejemplo 3: pipeline de placas con streams de objetos ==\n');
  console.log('Entrada: datos/placas.csv');
  console.log('Salida : salida/placas-validas.jsonl\n');

  await pipeline(
    fs.createReadStream(ENTRADA),      // bytes
    crearSeparadorDeLineas(),          // bytes  -> string (una línea)
    crearCsvAObjeto(),                 // string -> objeto
    crearValidadorDePlaca(alRechazar), // objeto -> objeto (filtra)
    crearEnriquecedor(2026),           // objeto -> objeto (agrega campos)
    mostrarEnConsola,                  // objeto -> objeto (muestra)
    crearConversorJsonLines(),         // objeto -> texto JSON
    fs.createWriteStream(SALIDA)       // texto  -> archivo
  );

  console.log(`\nResumen: ${resumen.validas} válidas, ${resumen.rechazadas} rechazadas.`);
}

main().catch((err) => {
  console.error('Error en el pipeline:', err.message);
  process.exitCode = 1;
});
