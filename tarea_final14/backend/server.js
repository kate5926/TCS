require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const placaRoutes = require('./routes/placaRoutes');
const conductorRoutes = require('./routes/conductorRoutes');
const { iniciarSocket } = require('./realtime/socket');
const detectarIdioma = require('./middleware/idioma');
const responderError = require('./controllers/responderError');
const { errorNegocio } = require('./services/errores');
const { crearAdminInicial } = require('./services/authService');

const app = express();
app.use(cors());
app.use(express.json());
app.use(detectarIdioma);

// Ruta publica para comprobar que el servidor esta encendido.
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Servicios REST
app.use('/api', authRoutes);       // /api/auth/...  (login, registro, perfil)
app.use('/api', placaRoutes);      // /api/placas      (protegido con JWT)
app.use('/api', conductorRoutes);  // /api/conductores (protegido con JWT)

// Cualquier otra ruta de la API responde 404 en JSON.
app.use('/api', (req, res) => responderError(req, res, errorNegocio(404, 'RUTA_NO_EXISTE')));

// Cuerpo JSON mal formado -> 400 en vez de una pagina de error HTML.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return responderError(req, res, errorNegocio(400, 'JSON_INVALIDO'));
  return responderError(req, res, err);
});

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  await sequelize.sync(); // crea las tablas si no existen
  await crearAdminInicial();
  // Express y Socket.IO comparten el mismo servidor HTTP (puerto 3000).
  const servidor = http.createServer(app);
  iniciarSocket(servidor);
  servidor.listen(PORT, () => console.log(`Backend + WebSockets escuchando en http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err);
  process.exit(1);
});
