const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// Usuarios que inician sesion. La contrasena NUNCA se guarda en texto plano:
// solo su hash (bcrypt).
const Usuario = sequelize.define('Usuario', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuario: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  nombre: { type: DataTypes.STRING(120), allowNull: false },
  password_hash: { type: DataTypes.STRING(100), allowNull: false },
  // admin: puede eliminar registros · operador: registra y edita
  rol: { type: DataTypes.ENUM('admin', 'operador'), allowNull: false, defaultValue: 'operador' },
}, {
  tableName: 'usuarios',
  timestamps: true,
});

module.exports = Usuario;
