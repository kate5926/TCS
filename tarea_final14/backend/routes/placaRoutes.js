const express = require('express');
const router = express.Router();
const c = require('../controllers/placaController');
const { autenticar, autorizar } = require('../middleware/autenticacion');

// Recurso REST /api/placas. Todas las rutas exigen un JWT valido;
// eliminar, ademas, exige el rol admin.
router.use('/placas', autenticar);

router.get('/placas', c.listar);             // 200 lista
router.get('/placas/:id', c.obtener);        // 200 uno · 404
router.post('/placas', c.crear);             // 201 creado · 400 · 409
router.put('/placas/:id', c.actualizar);     // 200 actualizado · 400 · 404 · 409 · 423
router.delete('/placas/:id', autorizar('admin'), c.eliminar); // 204 · 403 · 404 · 423

module.exports = router;
