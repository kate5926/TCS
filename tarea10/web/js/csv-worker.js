// Web Worker: lee y procesa el archivo CSV fuera del hilo principal.
// También guarda los datos y entrega la página de la tabla que se le pida (con filtro de búsqueda).
//
// Mensajes que recibe:
//   { tipo: 'procesar', archivo: File }
//   { tipo: 'pagina', pagina, tamano, filtro }
// Mensajes que envía:
//   { tipo: 'progreso', leidos, total, filas }
//   { tipo: 'listo', nombre, cabecera, totalFilas, filasIrregulares, separador, tiempoMs }
//   { tipo: 'pagina', filas, pagina, totalPaginas, totalFiltradas }
//   { tipo: 'error', mensaje }

let cabecera = [];
let filas = [];
let ultimoFiltro = null;
let indicesFiltrados = [];

self.onmessage = async (evento) => {
  const datos = evento.data;
  try {
    if (datos.tipo === 'procesar') {
      await procesarArchivo(datos.archivo);
    } else if (datos.tipo === 'pagina') {
      enviarPagina(datos.pagina, datos.tamano, datos.filtro);
    }
  } catch (error) {
    self.postMessage({ tipo: 'error', mensaje: error.message });
  }
};

async function procesarArchivo(archivo) {
  const inicio = performance.now();

  if (!archivo) throw new Error('No se recibió ningún archivo.');
  if (!/\.csv$/i.test(archivo.name)) throw new Error(`"${archivo.name}" no es un archivo .csv.`);
  if (archivo.size === 0) throw new Error(`El archivo "${archivo.name}" está vacío.`);

  // Se lee el archivo por partes (stream) para poder informar el progreso.
  const lector = archivo.stream().getReader();
  const decodificador = new TextDecoder('utf-8');
  const parser = crearParser();
  let leidos = 0;
  let ultimoAviso = 0;

  while (true) {
    const { done, value } = await lector.read();
    if (done) break;
    leidos += value.byteLength;
    parser.agregar(decodificador.decode(value, { stream: true }));

    const ahora = performance.now();
    if (ahora - ultimoAviso > 40) {
      ultimoAviso = ahora;
      self.postMessage({ tipo: 'progreso', leidos, total: archivo.size, filas: parser.registros.length });
    }
  }
  parser.agregar(decodificador.decode());
  parser.terminar();

  const registros = parser.registros.filter((r) => !(r.length === 1 && r[0].trim() === ''));
  if (registros.length === 0) throw new Error('El archivo no tiene datos.');

  cabecera = registros[0].map((c, i) => c.trim() || `Columna ${i + 1}`);
  filas = registros.slice(1);

  // Filas con más o menos columnas que la cabecera: se completan o recortan.
  let filasIrregulares = 0;
  for (let i = 0; i < filas.length; i++) {
    if (filas[i].length !== cabecera.length) {
      filasIrregulares++;
      const fila = filas[i].slice(0, cabecera.length);
      while (fila.length < cabecera.length) fila.push('');
      filas[i] = fila;
    }
  }

  ultimoFiltro = null;
  self.postMessage({ tipo: 'progreso', leidos: archivo.size, total: archivo.size, filas: filas.length });
  self.postMessage({
    tipo: 'listo',
    nombre: archivo.name,
    cabecera,
    totalFilas: filas.length,
    filasIrregulares,
    separador: parser.separador,
    tiempoMs: Math.round(performance.now() - inicio),
  });
}

// Parser de CSV que admite el texto por partes.
// Respeta los campos entre comillas ("..."), que pueden contener separadores,
// saltos de línea y comillas dobles escapadas ("").
function crearParser() {
  const estado = {
    separador: null,
    registros: [],
    campo: '',
    registro: [],
    entreComillas: false,
    comillaPendiente: false,
    pendienteCR: false,
  };

  function cerrarCampo() {
    estado.registro.push(estado.campo);
    estado.campo = '';
  }

  function cerrarRegistro() {
    cerrarCampo();
    estado.registros.push(estado.registro);
    estado.registro = [];
  }

  function detectarSeparador(texto) {
    const primeraLinea = texto.split(/\r?\n/)[0];
    const comas = (primeraLinea.match(/,/g) || []).length;
    const puntoYComa = (primeraLinea.match(/;/g) || []).length;
    return puntoYComa > comas ? ';' : ',';
  }

  return {
    get registros() {
      return estado.registros;
    },
    get separador() {
      return estado.separador;
    },
    agregar(texto) {
      if (!texto) return;
      if (estado.separador === null) {
        texto = texto.replace(/^﻿/, ''); // quita el BOM de Excel
        estado.separador = detectarSeparador(texto);
      }
      const sep = estado.separador;

      for (let i = 0; i < texto.length; i++) {
        const c = texto[i];

        if (estado.pendienteCR) {
          estado.pendienteCR = false;
          if (c === '\n') continue; // \r\n cuenta como un solo salto
        }

        if (estado.entreComillas) {
          if (estado.comillaPendiente) {
            estado.comillaPendiente = false;
            if (c === '"') {
              estado.campo += '"'; // "" dentro de comillas = una comilla
              continue;
            }
            estado.entreComillas = false; // la comilla anterior cerraba el campo
          } else if (c === '"') {
            estado.comillaPendiente = true;
            continue;
          } else {
            estado.campo += c;
            continue;
          }
        }

        if (c === '"' && estado.campo === '') {
          estado.entreComillas = true;
        } else if (c === sep) {
          cerrarCampo();
        } else if (c === '\n') {
          cerrarRegistro();
        } else if (c === '\r') {
          cerrarRegistro();
          estado.pendienteCR = true;
        } else {
          estado.campo += c;
        }
      }
    },
    terminar() {
      if (estado.campo !== '' || estado.registro.length > 0) cerrarRegistro();
    },
  };
}

function enviarPagina(pagina, tamano, filtro) {
  const texto = (filtro || '').trim().toLowerCase();

  // El filtro solo se recalcula cuando cambia el texto de búsqueda.
  if (texto !== ultimoFiltro) {
    ultimoFiltro = texto;
    indicesFiltrados = [];
    for (let i = 0; i < filas.length; i++) {
      if (!texto || filas[i].some((valor) => valor.toLowerCase().includes(texto))) {
        indicesFiltrados.push(i);
      }
    }
  }

  const totalPaginas = Math.max(1, Math.ceil(indicesFiltrados.length / tamano));
  const actual = Math.min(Math.max(1, pagina), totalPaginas);
  const desde = (actual - 1) * tamano;

  const filasPagina = indicesFiltrados.slice(desde, desde + tamano).map((i) => ({
    numero: i + 1,
    valores: filas[i],
  }));

  self.postMessage({
    tipo: 'pagina',
    filas: filasPagina,
    pagina: actual,
    totalPaginas,
    totalFiltradas: indicesFiltrados.length,
  });
}
