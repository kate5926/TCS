// Configuracion de JWT (JSON Web Token).
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn('[JWT] Falta JWT_SECRET en .env: se usa una clave de desarrollo.');
}

module.exports = {
  secreto: JWT_SECRET || 'clave-solo-para-desarrollo',
  expira: process.env.JWT_EXPIRA || '2h',
};
