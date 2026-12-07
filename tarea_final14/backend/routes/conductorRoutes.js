const express = require('express');
const router = express.Router();
const c = require('../controllers/conductorController');
const { autenticar, autorizar } = require('../middleware/autenticacion');

// Recurso REST /api/conductores. Todas las rutas exigen un JWT valido;
// eliminar, ademas, exige el rol admin.
router.use('/conductores', autenticar);

router.get('/conductores', c.listar);             // 200 lista
router.get('/conductores/:id', c.obtener);        // 200 uno · 404
router.post('/conductores', c.crear);             // 201 creado · 400 · 409
router.put('/conductores/:id', c.actualizar);     // 200 actualizado · 400 · 404 · 409 · 423
router.delete('/conductores/:id', autorizar('admin'), c.eliminar); // 204 · 403 · 404 · 423

module.exports = router;
