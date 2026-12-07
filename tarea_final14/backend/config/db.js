// Capa de datos (RDBMS) del diagrama de arquitectura.
// Unico lugar donde se configura la conexion fisica a PostgreSQL.
//
// Dos formas de configurarla:
//  - Desarrollo: DB_NAME, DB_USER, DB_PASSWORD, DB_HOST y DB_PORT (PostgreSQL local, sin SSL).
//  - Despliegue: DATABASE_URL con la cadena de conexion que da el proveedor (Neon, Render, etc.).
//    Estos servicios exigen SSL, por eso se activa por defecto. DB_SSL=false lo desactiva.
require('dotenv').config();
const { Sequelize } = require('sequelize');

const opcionesComunes = { dialect: 'postgres', logging: false };

let sequelize;

if (process.env.DATABASE_URL) {
  const usarSsl = process.env.DB_SSL !== 'false';
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    ...opcionesComunes,
    // rejectUnauthorized: true -> se verifica el certificado del servidor de base de datos.
    dialectOptions: usarSsl ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'katwil',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'postgres',
    {
      ...opcionesComunes,
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
    }
  );
}

module.exports = sequelize;
