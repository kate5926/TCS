const sequelize = require('../config/db');
const Placa = require('./Placa');
const Conductor = require('./Conductor');
const Usuario = require('./Usuario');

// Sin asociaciones: Placas, Conductores y Usuarios son modulos independientes.
module.exports = { sequelize, Placa, Conductor, Usuario };
