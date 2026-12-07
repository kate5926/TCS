const service = require('../services/conductorService');
const { notificarCambio } = require('../realtime/socket');
const responderError = require('./responderError');

const EVENTO = 'conductores:cambio';

// Id del navegador que hizo el cambio (lo envia el frontend en un header).
const socketOrigen = (req) => req.headers['x-socket-id'];

async function crear(req, res) {
  try {
    const dato = await service.crear(req.body);
    notificarCambio(EVENTO, 'creado', dato, socketOrigen(req));
    res.status(201).json(dato);
  } catch (e) { responderError(req, res, e); }
}

async function listar(req, res) {
  try {
    res.json(await service.listar());
  } catch (e) { responderError(req, res, e); }
}

async function obtener(req, res) {
  try {
    res.json(await service.obtener(req.params.id));
  } catch (e) { responderError(req, res, e); }
}

async function actualizar(req, res) {
  try {
    const actualizado = await service.actualizar(req.params.id, req.body, socketOrigen(req));
    notificarCambio(EVENTO, 'actualizado', actualizado, socketOrigen(req));
    res.json(actualizado);
  } catch (e) { responderError(req, res, e); }
}

async function eliminar(req, res) {
  try {
    await service.eliminar(req.params.id, socketOrigen(req));
    notificarCambio(EVENTO, 'eliminado', { id: Number(req.params.id) }, socketOrigen(req));
    res.status(204).send();
  } catch (e) { responderError(req, res, e); }
}

module.exports = { crear, listar, obtener, actualizar, eliminar };
