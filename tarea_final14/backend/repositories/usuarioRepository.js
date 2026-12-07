const { Usuario } = require('../models');

const crear = (data) => Usuario.create(data);
const buscarPorUsuario = (usuario) => Usuario.findOne({ where: { usuario } });
const buscarPorId = (id) => Usuario.findByPk(id);
const contar = () => Usuario.count();

module.exports = { crear, buscarPorUsuario, buscarPorId, contar };
