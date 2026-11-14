// Lógica de la vista: listas desplegables encadenadas y tabla de idiomas.
// Flujo:  cargar regiones  ->  elegir región  ->  cargar países  ->  elegir país  ->  cargar idiomas

const NOMBRES_REGION = {
  Africa: 'África',
  Americas: 'América',
  Antarctic: 'Antártico',
  'Antarctic Ocean': 'Océano Antártico',
  Asia: 'Asia',
  Europe: 'Europa',
  Oceania: 'Oceanía',
  Polar: 'Polar',
};

const el = {
  region: document.getElementById('region'),
  pais: document.getElementById('pais'),
  estado: document.getElementById('estado'),
  error: document.getElementById('error'),
  errorTexto: document.getElementById('errorTexto'),
  reintentar: document.getElementById('reintentar'),
  panelPais: document.getElementById('panelPais'),
  bandera: document.getElementById('bandera'),
  nombrePais: document.getElementById('nombrePais'),
  datosPais: document.getElementById('datosPais'),
  cuerpoTabla: document.getElementById('cuerpoTabla'),
  registro: document.getElementById('registro'),
};

// Los países de cada región se guardan para no volver a pedirlos.
const cachePaises = new Map();

// Si el usuario cambia de región o país antes de que llegue la respuesta anterior,
// esa petición se cancela para que no sobrescriba la pantalla con datos viejos.
let controladorPaises = null;
let controladorPais = null;
let accionReintentar = null;

// ---------- 1. Regiones (al abrir la página) ----------
async function cargarRegiones() {
  mostrarEstado('Cargando regiones...', true);
  ocultarError();
  try {
    const regiones = await ApiPaises.obtenerRegiones();
    llenarSelect(
      el.region,
      regiones.map((r) => ({ valor: r, texto: NOMBRES_REGION[r] || r })),
      'Selecciona una región'
    );
    el.region.disabled = false;
    mostrarEstado(`${regiones.length} regiones disponibles.`);
  } catch (error) {
    llenarSelect(el.region, [], 'No se pudieron cargar');
    mostrarError(error.message, cargarRegiones);
  }
}

// ---------- 2. Países de la región elegida ----------
el.region.addEventListener('change', () => cargarPaises(el.region.value));

async function cargarPaises(region) {
  controladorPaises?.abort();
  controladorPais?.abort();
  ocultarError();
  el.panelPais.hidden = true;
  el.pais.disabled = true;

  if (!region) {
    llenarSelect(el.pais, [], 'Primero elige una región');
    mostrarEstado('');
    return;
  }

  llenarSelect(el.pais, [], 'Cargando países...');
  mostrarEstado(`Cargando países de ${NOMBRES_REGION[region] || region}...`, true);

  try {
    let paises = cachePaises.get(region);
    let desdeCache = true;
    if (!paises) {
      desdeCache = false;
      controladorPaises = new AbortController();
      const datos = await ApiPaises.obtenerPaisesDeRegion(region, controladorPaises.signal);
      paises = datos
        .map((p) => ({ valor: p.alpha3Code, texto: p.name }))
        .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
      cachePaises.set(region, paises);
    }

    llenarSelect(el.pais, paises, 'Selecciona un país');
    el.pais.disabled = false;
    mostrarEstado(
      `${paises.length} países en ${NOMBRES_REGION[region] || region}` + (desdeCache ? ' (tomados de la caché, sin nueva petición).' : '.')
    );
  } catch (error) {
    if (error.name === 'AbortError') return; // el usuario eligió otra región
    llenarSelect(el.pais, [], 'No se pudieron cargar');
    mostrarError(error.message, () => cargarPaises(region));
  }
}

// ---------- 3. Idiomas del país elegido ----------
el.pais.addEventListener('change', () => cargarPais(el.pais.value));

async function cargarPais(codigo) {
  controladorPais?.abort();
  ocultarError();

  if (!codigo) {
    el.panelPais.hidden = true;
    return;
  }

  mostrarEstado(`Consultando ${el.pais.selectedOptions[0].text}...`, true);
  controladorPais = new AbortController();

  try {
    const pais = await ApiPaises.obtenerPais(codigo, controladorPais.signal);
    mostrarPais(pais);
    mostrarEstado(`${pais.name}: ${pais.languages.length} idioma(s).`);
  } catch (error) {
    if (error.name === 'AbortError') return;
    el.panelPais.hidden = true;
    mostrarError(error.message, () => cargarPais(codigo));
  }
}

function mostrarPais(pais) {
  el.bandera.src = pais.flags?.png || '';
  el.bandera.alt = 'Bandera de ' + pais.name;
  el.nombrePais.textContent = pais.name;
  el.datosPais.textContent =
    `Nombre nativo: ${pais.nativeName}  ·  Capital: ${pais.capital || '-'}  ·  ` +
    `Subregión: ${pais.subregion || '-'}  ·  Población: ${(pais.population || 0).toLocaleString('es-PE')}`;

  const filas = (pais.languages || []).map((idioma, i) => {
    const tr = document.createElement('tr');
    tr.append(
      celda(i + 1),
      celda(idioma.name),
      celda(idioma.nativeName, 'nativo'),
      celda(idioma.iso639_1 || '-'),
      celda(idioma.iso639_2 || '-')
    );
    return tr;
  });
  el.cuerpoTabla.replaceChildren(...filas);
  el.panelPais.hidden = false;
}

// ---------- Utilidades ----------
function llenarSelect(select, opciones, textoInicial) {
  const lista = [new Option(textoInicial, '')];
  opciones.forEach((o) => lista.push(new Option(o.texto, o.valor)));
  select.replaceChildren(...lista);
}

function celda(texto, clase) {
  const td = document.createElement('td');
  td.textContent = texto;
  if (clase) td.className = clase;
  return td;
}

function mostrarEstado(texto, cargando = false) {
  el.estado.textContent = texto;
  el.estado.classList.toggle('cargando', cargando);
}

function mostrarError(texto, reintentar) {
  mostrarEstado('');
  el.errorTexto.textContent = texto;
  accionReintentar = reintentar;
  el.error.hidden = false;
}

function ocultarError() {
  el.error.hidden = true;
}

el.reintentar.addEventListener('click', () => accionReintentar && accionReintentar());

// Registro visible de las llamadas a la API.
ApiPaises.alTerminar(({ url, estado, ok, ms }) => {
  const li = document.createElement('li');
  const marca = document.createElement('span');
  marca.className = ok ? 'ok' : 'fallo';
  marca.textContent = `[${estado}]`;
  const tiempo = document.createElement('span');
  tiempo.className = 'tiempo';
  tiempo.textContent = ` ${ms} ms`;
  li.append(marca, ` GET ${url}`, tiempo);
  el.registro.append(li);
});

cargarRegiones();
