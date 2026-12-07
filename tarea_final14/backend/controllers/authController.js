const service = require('../services/authService');
const responderError = require('./responderError');

async function registrar(req, res) {
  try {
    res.status(201).json(await service.registrar(req.body));
  } catch (e) { responderError(req, res, e); }
}

async function login(req, res) {
  try {
    res.json(await service.login(req.body));
  } catch (e) { responderError(req, res, e); }
}

// req.usuario lo coloca el middleware autenticar a partir del token.
async function perfil(req, res) {
  try {
    res.json(await service.perfil(Number(req.usuario.sub)));
  } catch (e) { responderError(req, res, e); }
}

module.exports = { registrar, login, perfil };
