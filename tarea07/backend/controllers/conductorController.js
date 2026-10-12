const service = require('../services/conductorService');
const { notificarCambio } = require('../realtime/socket');

const EVENTO = 'conductores:cambio';

// Id del navegador que hizo el cambio (lo envia el frontend en un header).
const socketOrigen = (req) => req.headers['x-socket-id'];

async function crear(req, res) {
  try {
    const sesionId = req.headers['x-sesion-id'] || 'anonimo';
    const creado = await service.crear(req.body, sesionId);
    notificarCambio(EVENTO, 'creado', creado, socketOrigen(req));
    res.status(201).json(creado);
  } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
}

async function listar(req, res) {
  try {
    const { data, origen } = await service.listar();
    res.set('X-Data-Source', origen);
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
}

async function actualizar(req, res) {
  try {
    const actualizado = await service.actualizar(req.params.id, req.body);
    notificarCambio(EVENTO, 'actualizado', actualizado, socketOrigen(req));
    res.json(actualizado);
  } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
}

async function eliminar(req, res) {
  try {
    await service.eliminar(req.params.id);
    notificarCambio(EVENTO, 'eliminado', { id: Number(req.params.id) }, socketOrigen(req));
    res.status(204).send();
  } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
}

module.exports = { crear, listar, actualizar, eliminar };
