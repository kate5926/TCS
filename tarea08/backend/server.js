require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const { sequelize } = require('./models');
const placaRoutes = require('./routes/placaRoutes');
const conductorRoutes = require('./routes/conductorRoutes');
const { iniciarSocket } = require('./realtime/socket');
const detectarIdioma = require('./middleware/idioma');

const app = express();
app.use(cors());
app.use(express.json());
app.use(detectarIdioma);

app.use('/api', placaRoutes);
app.use('/api', conductorRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  await sequelize.sync(); // crea las tablas si no existen
  // Express y Socket.IO comparten el mismo servidor HTTP (puerto 3000).
  const servidor = http.createServer(app);
  iniciarSocket(servidor);
  servidor.listen(PORT, () => console.log(`Backend + WebSockets escuchando en http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err);
  process.exit(1);
});
