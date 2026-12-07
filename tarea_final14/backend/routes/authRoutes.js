const express = require('express');
const router = express.Router();
const c = require('../controllers/authController');
const { autenticar } = require('../middleware/autenticacion');

// Rutas publicas: no piden token.
router.post('/auth/registro', c.registrar);
router.post('/auth/login', c.login);

// Ruta protegida: devuelve el usuario dueno del token.
router.get('/auth/perfil', autenticar, c.perfil);

module.exports = router;
