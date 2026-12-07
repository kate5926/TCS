// Carga datos de demostración para la presentación: placas, conductores y un usuario operador.
//
// Usa los mismos servicios de la capa de negocio que la API, así que los datos pasan
// por las mismas validaciones. Se puede ejecutar varias veces: lo que ya existe se omite.
//
// Uso (desde tarea_final14/backend):
//   Base de datos local:      npm run datos-demo
//   Base de datos en Neon:    $env:DATABASE_URL="postgresql://..."; npm run datos-demo      (PowerShell)
//
// Contraseña del operador: variable DEMO_OPERADOR_PASSWORD (por defecto Operador2026).

require('dotenv').config();
const { sequelize } = require('../models');
const authService = require('../services/authService');
const placaService = require('../services/placaService');
const conductorService = require('../services/conductorService');

const PLACAS = [
  ['TRK-101', 'tracto'], ['TRK-102', 'tracto'], ['TRK-103', 'tracto'], ['TRK-104', 'tracto'],
  ['TRK-105', 'tracto'], ['TRK-106', 'tracto'], ['CRT-201', 'carreta'], ['CRT-202', 'carreta'],
  ['CRT-203', 'carreta'], ['CRT-204', 'carreta'], ['CRT-205', 'carreta'], ['CRT-206', 'carreta'],
];

const CONDUCTORES = [
  ['Juan Carlos Perez Gomez', '45879632', 'Q45879632'],
  ['Maria Elena Lopez Diaz', '70214589', 'Q70214589'],
  ['Carlos Alberto Ramos Soto', '41236587', 'Q41236587'],
  ['Ana Lucia Torres Rivas', '48745123', 'Q48745123'],
  ['Luis Miguel Quispe Mamani', '72569841', 'Q72569841'],
  ['Rosa Maria Huaman Ccori', '46985231', 'Q46985231'],
  ['Jorge Luis Mamani Condori', '43125698', 'Q43125698'],
  ['Patricia Salas Valdivia', '73698521', 'Q73698521'],
];

const OPERADOR = {
  usuario: 'operador',
  nombre: 'Operador Demo',
  password: process.env.DEMO_OPERADOR_PASSWORD || 'Operador2026',
};

// Ejecuta la creación y cuenta si se creó o si ya existía (409).
async function crearSiNoExiste(crear, resumen) {
  try {
    await crear();
    resumen.creados++;
  } catch (e) {
    if (e.status === 409) resumen.existentes++;
    else throw e;
  }
}

async function main() {
  const destino = process.env.DATABASE_URL ? 'DATABASE_URL (nube)' : `${process.env.DB_NAME || 'katwil'} (local)`;
  console.log(`Base de datos: ${destino}`);

  await sequelize.authenticate();
  await sequelize.sync(); // crea las tablas si todavía no existen
  await authService.crearAdminInicial();

  const usuarios = { creados: 0, existentes: 0 };
  await crearSiNoExiste(() => authService.registrar(OPERADOR, 'operador'), usuarios);

  const placas = { creados: 0, existentes: 0 };
  for (const [placa, categoria] of PLACAS) {
    await crearSiNoExiste(() => placaService.crear({ placa, categoria }), placas);
  }

  const conductores = { creados: 0, existentes: 0 };
  for (const [nombre, dni, numero_licencia] of CONDUCTORES) {
    await crearSiNoExiste(() => conductorService.crear({ nombre, dni, numero_licencia }), conductores);
  }

  console.log(`Usuario operador: ${usuarios.creados} creado, ${usuarios.existentes} ya existía`);
  console.log(`Placas:           ${placas.creados} creadas, ${placas.existentes} ya existían`);
  console.log(`Conductores:      ${conductores.creados} creados, ${conductores.existentes} ya existían`);
  console.log(`\nCuenta de operador para la demo: ${OPERADOR.usuario} / ${OPERADOR.password}`);
}

main()
  .catch((e) => {
    console.error('No se pudieron cargar los datos:', e.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
