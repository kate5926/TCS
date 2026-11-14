// Servidor estático mínimo para probar la página.
// Los Web Workers no se pueden cargar abriendo index.html con doble clic (file://),
// el navegador exige que la página se sirva por http://.
//
// Uso:  node servidor.js     y abrir  http://localhost:8080

const http = require('http');
const fs = require('fs');
const path = require('path');

const PUERTO = process.env.PORT || 8080;
const RAIZ = __dirname;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
};

http
  .createServer((req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const archivo = path.join(RAIZ, ruta === '/' ? 'index.html' : ruta);

    if (!archivo.startsWith(RAIZ)) {
      res.writeHead(403).end('Prohibido');
      return;
    }

    fs.readFile(archivo, (err, contenido) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
        return;
      }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
      res.end(contenido);
    });
  })
  .listen(PUERTO, () => console.log(`Servidor listo en http://localhost:${PUERTO}`));
