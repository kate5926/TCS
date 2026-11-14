// Hilo principal: maneja la interfaz y se comunica con el Web Worker.
// No lee ni procesa el CSV: eso lo hace js/csv-worker.js.

const FILAS_POR_PAGINA = 50;

const el = {
  archivo: document.getElementById('archivo'),
  zonaCarga: document.getElementById('zonaCarga'),
  reloj: document.getElementById('reloj'),
  estadoWorker: document.getElementById('estadoWorker'),
  detalleWorker: document.getElementById('detalleWorker'),
  progreso: document.getElementById('progreso'),
  progresoBarra: document.getElementById('progresoBarra'),
  progresoTexto: document.getElementById('progresoTexto'),
  mensaje: document.getElementById('mensaje'),
  panelTabla: document.getElementById('panelTabla'),
  tituloTabla: document.getElementById('tituloTabla'),
  resumen: document.getElementById('resumen'),
  buscar: document.getElementById('buscar'),
  thead: document.querySelector('#tabla thead'),
  tbody: document.querySelector('#tabla tbody'),
  anterior: document.getElementById('anterior'),
  siguiente: document.getElementById('siguiente'),
  pagina: document.getElementById('pagina'),
};

let worker = null;
let paginaActual = 1;
let totalPaginas = 1;
let infoArchivo = null;

// ---------- Reloj del hilo principal ----------
// Si el hilo principal se bloqueara, este reloj se detendría.
const inicioReloj = performance.now();
function actualizarReloj() {
  el.reloj.textContent = ((performance.now() - inicioReloj) / 1000).toFixed(1) + ' s';
  requestAnimationFrame(actualizarReloj);
}
requestAnimationFrame(actualizarReloj);

// ---------- Carga del archivo ----------
el.archivo.addEventListener('change', () => {
  if (el.archivo.files.length > 0) procesar(el.archivo.files[0]);
  el.archivo.value = ''; // permite volver a elegir el mismo archivo
});

['dragenter', 'dragover'].forEach((tipo) =>
  el.zonaCarga.addEventListener(tipo, (e) => {
    e.preventDefault();
    el.zonaCarga.classList.add('arrastrando');
  })
);
['dragleave', 'drop'].forEach((tipo) =>
  el.zonaCarga.addEventListener(tipo, () => el.zonaCarga.classList.remove('arrastrando'))
);
el.zonaCarga.addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length > 0) procesar(e.dataTransfer.files[0]);
});

function procesar(archivo) {
  if (!window.Worker) {
    mostrarMensaje('Este navegador no soporta Web Workers.', true);
    return;
  }

  // Si había un worker trabajando con otro archivo, se termina.
  if (worker) worker.terminate();

  worker = new Worker('js/csv-worker.js');
  worker.onmessage = recibirMensaje;
  worker.onerror = (e) => {
    mostrarMensaje('Error en el worker: ' + e.message, true);
    marcarWorker('Error', 'El worker se detuvo.');
  };

  paginaActual = 1;
  el.buscar.value = '';
  el.panelTabla.hidden = true;
  el.mensaje.hidden = true;
  el.progreso.hidden = false;
  actualizarProgreso(0, archivo.size, 0);
  marcarWorker('Procesando...', `Leyendo "${archivo.name}" (${formatearBytes(archivo.size)})`);

  // El objeto File se copia al worker; el hilo principal no lee su contenido.
  worker.postMessage({ tipo: 'procesar', archivo });
}

// ---------- Mensajes que llegan del worker ----------
function recibirMensaje(evento) {
  const datos = evento.data;

  switch (datos.tipo) {
    case 'progreso':
      actualizarProgreso(datos.leidos, datos.total, datos.filas);
      break;

    case 'listo':
      infoArchivo = datos;
      marcarWorker('Terminado', `${formatearNumero(datos.totalFilas)} filas en ${datos.tiempoMs} ms`);
      mostrarMensaje(
        `Archivo "${datos.nombre}" procesado en el Web Worker: ${formatearNumero(datos.totalFilas)} filas, ` +
          `${datos.cabecera.length} columnas, separador "${datos.separador}".` +
          (datos.filasIrregulares > 0
            ? ` Atención: ${datos.filasIrregulares} fila(s) no tenían ${datos.cabecera.length} columnas y se ajustaron.`
            : ''),
        false
      );
      dibujarCabecera(datos.cabecera);
      el.tituloTabla.textContent = datos.nombre;
      el.panelTabla.hidden = false;
      pedirPagina(1);
      break;

    case 'pagina':
      paginaActual = datos.pagina;
      totalPaginas = datos.totalPaginas;
      dibujarFilas(datos.filas);
      actualizarPaginacion(datos.totalFiltradas);
      break;

    case 'error':
      el.progreso.hidden = true;
      el.panelTabla.hidden = true;
      marcarWorker('Error', datos.mensaje);
      mostrarMensaje(datos.mensaje, true);
      break;
  }
}

// ---------- Tabla ----------
function pedirPagina(pagina) {
  worker.postMessage({
    tipo: 'pagina',
    pagina,
    tamano: FILAS_POR_PAGINA,
    filtro: el.buscar.value,
  });
}

function dibujarCabecera(cabecera) {
  const tr = document.createElement('tr');
  tr.appendChild(crearCelda('th', '#', 'numero-fila'));
  cabecera.forEach((titulo) => tr.appendChild(crearCelda('th', titulo)));
  el.thead.replaceChildren(tr);
}

function dibujarFilas(filas) {
  const fragmento = document.createDocumentFragment();

  if (filas.length === 0) {
    const tr = document.createElement('tr');
    const td = crearCelda('td', 'No hay filas que coincidan con la búsqueda.');
    td.colSpan = infoArchivo.cabecera.length + 1;
    tr.appendChild(td);
    fragmento.appendChild(tr);
  }

  filas.forEach((fila) => {
    const tr = document.createElement('tr');
    tr.appendChild(crearCelda('td', fila.numero, 'numero-fila'));
    fila.valores.forEach((valor) => tr.appendChild(crearCelda('td', valor)));
    fragmento.appendChild(tr);
  });

  el.tbody.replaceChildren(fragmento);
}

// textContent evita que el contenido del CSV se interprete como HTML.
function crearCelda(etiqueta, texto, clase) {
  const celda = document.createElement(etiqueta);
  celda.textContent = texto;
  if (clase) celda.className = clase;
  return celda;
}

function actualizarPaginacion(totalFiltradas) {
  el.pagina.textContent = `Página ${paginaActual} de ${totalPaginas}`;
  el.anterior.disabled = paginaActual <= 1;
  el.siguiente.disabled = paginaActual >= totalPaginas;

  const filtro = el.buscar.value.trim();
  el.resumen.textContent = filtro
    ? `${formatearNumero(totalFiltradas)} de ${formatearNumero(infoArchivo.totalFilas)} filas coinciden con "${filtro}".`
    : `Mostrando ${FILAS_POR_PAGINA} filas por página de un total de ${formatearNumero(infoArchivo.totalFilas)}.`;
}

el.anterior.addEventListener('click', () => pedirPagina(paginaActual - 1));
el.siguiente.addEventListener('click', () => pedirPagina(paginaActual + 1));

let esperaBusqueda = null;
el.buscar.addEventListener('input', () => {
  clearTimeout(esperaBusqueda);
  esperaBusqueda = setTimeout(() => pedirPagina(1), 200);
});

// ---------- Utilidades de interfaz ----------
function actualizarProgreso(leidos, total, filas) {
  const porcentaje = total > 0 ? Math.round((leidos / total) * 100) : 0;
  el.progresoBarra.style.width = porcentaje + '%';
  el.progresoTexto.textContent = `${porcentaje} %  -  ${formatearNumero(filas)} filas leídas`;
}

function marcarWorker(estado, detalle) {
  el.estadoWorker.textContent = estado;
  el.detalleWorker.textContent = detalle;
}

function mostrarMensaje(texto, esError) {
  el.mensaje.textContent = texto;
  el.mensaje.classList.toggle('error', esError);
  el.mensaje.hidden = false;
}

function formatearNumero(n) {
  return n.toLocaleString('es-PE');
}

function formatearBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
