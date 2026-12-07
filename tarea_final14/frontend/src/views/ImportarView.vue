<template>
  <section class="importar">
    <!-- Paso 1: elegir el archivo -->
    <div class="card paso">
      <div class="card-head">
        <div>
          <h2>{{ t('importar.paso1') }}</h2>
          <p class="sub">{{ t('importar.paso1Desc') }}</p>
        </div>
        <div class="toolbar">
          <a class="enlace" href="/placas-ejemplo.csv" download>{{ t('importar.ejemplo') }}</a>
          <a class="enlace" href="/placas-50000.csv" download>{{ t('importar.ejemploGrande') }}</a>
        </div>
      </div>

      <label
        class="zona"
        :class="{ arrastrando }"
        @dragover.prevent="arrastrando = true"
        @dragleave="arrastrando = false"
        @drop.prevent="soltar"
      >
        <Icono nombre="archivo" :size="34" />
        <strong>{{ archivo ? archivo.name : t('importar.elegir') }}</strong>
        <span>{{ archivo ? t('importar.tamano', { kb: (archivo.size / 1024).toFixed(1) }) : t('importar.formato') }}</span>
        <input type="file" accept=".csv,text/csv" class="sr-only" @change="elegir" />
      </label>

      <!-- Mientras el worker trabaja la pagina sigue respondiendo -->
      <div v-if="procesando" class="estado-worker">
        <span class="girando"></span>
        <div class="estado-texto">
          <strong>{{ t('importar.procesando') }}</strong>
          <span>{{ t('importar.filasProcesadas', { n: progresoWorker.procesadas, total: progresoWorker.total || '…' }) }}</span>
        </div>
        <span class="reloj">{{ t('importar.paginaActiva', { ms: relojMs }) }}</span>
      </div>
      <p v-if="errorArchivo" class="error error-carga">{{ errorArchivo }}</p>
    </div>

    <!-- Paso 2: resultado de la validacion hecha por el worker -->
    <div v-if="resultado" class="card paso">
      <div class="card-head">
        <div>
          <h2>{{ t('importar.paso2') }}</h2>
          <p class="sub">{{ t('importar.validadoEn', { n: resultado.resumen.total, ms: resultado.milisegundos }) }}</p>
        </div>
      </div>

      <div class="resumen">
        <button
          v-for="f in FILTROS"
          :key="f.valor"
          type="button"
          class="chip"
          :class="[f.valor, { activo: filtro === f.valor }]"
          @click="filtro = f.valor"
        >
          <strong>{{ f.valor === 'todas' ? resultado.resumen.total : resultado.resumen[f.valor] }}</strong>
          {{ t(f.etiqueta) }}
        </button>
      </div>

      <div class="tabla-contenedor">
        <table v-if="filasVisibles.length">
          <thead>
            <tr>
              <th>{{ t('importar.colLinea') }}</th>
              <th>{{ t('importar.colDato') }}</th>
              <th>{{ t('importar.colEstado') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filasVisibles" :key="f.numero">
              <td class="mono">{{ f.numero }}</td>
              <td>
                <span v-if="f.placa" class="matricula">{{ f.placa }}</span>
                <span v-else class="mono">{{ f.original || '—' }}</span>
                <span v-if="f.categoria" class="pastilla" :class="f.categoria">{{ t(`placas.categoria${f.categoria === 'tracto' ? 'Tracto' : 'Carreta'}`) }}</span>
              </td>
              <td>
                <span class="estado" :class="f.estado">{{ t(`importar.estado.${f.estado}`) }}</span>
                <small v-if="f.motivo" class="motivo">{{ t(f.motivo) }}</small>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="vacio">{{ t('comun.sinRegistros') }}</div>
      </div>
      <p v-if="filasFiltradas.length > MAX_VISIBLES" class="nota">
        {{ t('importar.mostrando', { n: MAX_VISIBLES, total: filasFiltradas.length }) }}
      </p>
    </div>

    <!-- Paso 3: registrar las validas con llamadas asincronas al servicio REST -->
    <div v-if="resultado" class="card paso">
      <div class="card-head">
        <div>
          <h2>{{ t('importar.paso3') }}</h2>
          <p class="sub">{{ t('importar.paso3Desc', { limite: PETICIONES_SIMULTANEAS }) }}</p>
        </div>
        <div class="toolbar">
          <button v-if="importando" class="btn-ghost" @click="detener">{{ t('importar.detener') }}</button>
          <button v-else :disabled="!aImportar.length" @click="importar">
            <Icono nombre="subir" :size="17" />
            {{ t('importar.registrar', { n: aImportar.length }) }}
          </button>
        </div>
      </div>

      <div class="cuerpo">
        <p v-if="validas.length > MAX_IMPORTAR" class="nota">{{ t('importar.limite', { n: MAX_IMPORTAR }) }}</p>

        <div v-if="subida.total" class="subida">
          <div class="barra"><span :style="{ width: `${(subida.hechas / subida.total) * 100}%` }"></span></div>
          <p class="subida-texto">
            {{ t('importar.avance', { hechas: subida.hechas, total: subida.total }) }}
            · <span class="ok">{{ t('importar.creadas', { n: subida.creadas }) }}</span>
            · <span class="mal">{{ t('importar.rechazadas', { n: subida.rechazos.length }) }}</span>
            <template v-if="subida.ms"> · {{ t('importar.duracion', { s: (subida.ms / 1000).toFixed(1) }) }}</template>
          </p>
          <p v-if="subida.detenido" class="nota">{{ t('importar.detenido') }}</p>
          <ul v-if="subida.rechazos.length" class="rechazos">
            <li v-for="r in subida.rechazos.slice(0, 20)" :key="r.placa">
              <span class="matricula">{{ r.placa }}</span> {{ r.mensaje }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, computed, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from '../components/Icono.vue';
import api, { mensajeError } from '../services/api';
import { ejecutarConLimite } from '../utils/asincrono';

const { t } = useI18n();

const MAX_VISIBLES = 100;          // filas que se dibujan en la tabla
const MAX_IMPORTAR = 1000;         // placas que se registran como maximo por archivo
const PETICIONES_SIMULTANEAS = 5;  // llamadas al servidor en curso a la vez

const FILTROS = [
  { valor: 'todas', etiqueta: 'importar.filtro.todas' },
  { valor: 'valida', etiqueta: 'importar.filtro.valida' },
  { valor: 'invalida', etiqueta: 'importar.filtro.invalida' },
  { valor: 'repetida', etiqueta: 'importar.filtro.repetida' },
  { valor: 'existe', etiqueta: 'importar.filtro.existe' },
];

const archivo = ref(null);
const arrastrando = ref(false);
const procesando = ref(false);
const errorArchivo = ref('');
const progresoWorker = reactive({ procesadas: 0, total: 0 });
const resultado = ref(null);
const filtro = ref('todas');

// ---------- Web Worker ----------
let worker = null;

function crearWorker() {
  worker?.terminate();
  // Vite empaqueta el worker como modulo (puede usar import).
  worker = new Worker(new URL('../workers/importarPlacas.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.tipo === 'progreso') {
      progresoWorker.procesadas = data.procesadas;
      progresoWorker.total = data.total;
    } else if (data.tipo === 'resultado') {
      resultado.value = data;
      terminarProceso();
    } else if (data.tipo === 'error') {
      errorArchivo.value = t(data.clave);
      terminarProceso();
    }
  };
  worker.onerror = () => {
    errorArchivo.value = t('importar.errorLectura');
    terminarProceso();
  };
}

// Reloj que se actualiza en cada cuadro mientras el worker trabaja:
// si la pagina se congelara, el numero dejaria de avanzar.
const relojMs = ref(0);
let inicioReloj = 0;
let cuadro = 0;
function avanzarReloj() {
  relojMs.value = Math.round(performance.now() - inicioReloj);
  cuadro = requestAnimationFrame(avanzarReloj);
}

function terminarProceso() {
  procesando.value = false;
  cancelAnimationFrame(cuadro);
}

async function procesar(file) {
  if (!file) return;
  archivo.value = file;
  resultado.value = null;
  errorArchivo.value = '';
  reiniciarSubida();
  filtro.value = 'todas';
  progresoWorker.procesadas = 0;
  progresoWorker.total = 0;
  procesando.value = true;
  inicioReloj = performance.now();
  avanzarReloj();

  try {
    // Llamada asincrona: placas ya registradas, para marcar las que ya existen.
    const { data } = await api.listarPlacas();
    crearWorker();
    // El File se envia al worker; la lectura y validacion ocurren alla.
    worker.postMessage({ archivo: file, existentes: data.map((p) => p.placa) });
  } catch (e) {
    errorArchivo.value = mensajeError(e, 'comun.errorCarga');
    terminarProceso();
  }
}

function elegir(evento) {
  procesar(evento.target.files[0]);
  evento.target.value = ''; // permite volver a elegir el mismo archivo
}

function soltar(evento) {
  arrastrando.value = false;
  procesar(evento.dataTransfer.files[0]);
}

const filasFiltradas = computed(() => {
  if (!resultado.value) return [];
  const { filas } = resultado.value;
  return filtro.value === 'todas' ? filas : filas.filter((f) => f.estado === filtro.value);
});
const filasVisibles = computed(() => filasFiltradas.value.slice(0, MAX_VISIBLES));
const validas = computed(() => resultado.value?.filas.filter((f) => f.estado === 'valida') || []);
const aImportar = computed(() => (subida.terminado ? [] : validas.value.slice(0, MAX_IMPORTAR)));

// ---------- Registro con llamadas asincronas ----------
const importando = ref(false);
const subida = reactive({ total: 0, hechas: 0, creadas: 0, rechazos: [], ms: 0, detenido: false, terminado: false });
let controlador = null;

function reiniciarSubida() {
  Object.assign(subida, { total: 0, hechas: 0, creadas: 0, rechazos: [], ms: 0, detenido: false, terminado: false });
}

async function importar() {
  const lote = aImportar.value;
  reiniciarSubida();
  subida.total = lote.length;
  importando.value = true;
  controlador = new AbortController();
  const inicio = performance.now();

  // Cada tarea es una llamada POST /api/placas; se ejecutan de 5 en 5.
  const tareas = lote.map((f) => () => api.crearPlaca(
    { placa: f.placa, categoria: f.categoria },
    { signal: controlador.signal },
  ));

  await ejecutarConLimite(tareas, PETICIONES_SIMULTANEAS, {
    senal: controlador.signal,
    alAvanzar: (hechas, total, r) => {
      subida.hechas = hechas;
      if (r.ok) subida.creadas++;
      else if (r.error.code !== 'ERR_CANCELED') {
        subida.rechazos.push({
          placa: JSON.parse(r.error.config?.data || '{}').placa,
          mensaje: mensajeError(r.error, 'placas.errorGeneric'),
        });
      }
    },
  });

  subida.ms = performance.now() - inicio;
  subida.detenido = controlador.signal.aborted;
  subida.terminado = true;
  importando.value = false;
}

function detener() {
  controlador?.abort();
}

onUnmounted(() => {
  worker?.terminate();
  controlador?.abort();
  cancelAnimationFrame(cuadro);
});
</script>

<style scoped>
.importar { display: flex; flex-direction: column; gap: 1.25rem; }

.enlace { font-size: 0.85rem; font-weight: 600; color: var(--accent); text-decoration: none; }
.enlace:hover { text-decoration: underline; }

.zona {
  margin: 1.25rem;
  padding: 2rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
  border: 2px dashed var(--line);
  border-radius: var(--radius);
  color: var(--ink-faint);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.zona:hover, .zona.arrastrando { border-color: var(--accent); background: var(--accent-soft); }
.zona strong { color: var(--ink); }
.zona span { font-size: 0.82rem; }

.estado-worker {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
  margin: 0 1.25rem 1.25rem;
  padding: 0.8rem 1rem;
  background: var(--accent-soft);
  border-radius: var(--radius-sm);
}
.estado-texto { display: flex; flex-direction: column; font-size: 0.85rem; flex: 1; }
.reloj { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.8rem; color: var(--accent-dark); }
.girando {
  width: 22px; height: 22px;
  border: 3px solid rgba(29, 111, 165, 0.25);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: girar 0.8s linear infinite;
}
@keyframes girar { to { transform: rotate(360deg); } }

.resumen { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 1rem 1.25rem; border-bottom: 1px solid var(--line); }
.chip {
  background: var(--surface);
  color: var(--ink-soft);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-weight: 500;
  padding: 0.4rem 0.85rem;
}
.chip strong { color: var(--ink); }
.chip:hover { background: var(--bg); }
.chip.activo { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-dark); }

.estado { font-size: 0.78rem; font-weight: 600; padding: 0.15rem 0.55rem; border-radius: 999px; }
.estado.valida { color: var(--success); background: var(--success-soft); }
.estado.invalida { color: var(--danger); background: var(--danger-soft); }
.estado.repetida, .estado.existe { color: var(--warning); background: var(--warning-soft); }
.motivo { display: block; margin-top: 0.2rem; color: var(--ink-faint); font-size: 0.78rem; }
td .pastilla { margin-left: 0.5rem; }

.nota { margin: 0; padding: 0.8rem 1.25rem; font-size: 0.82rem; color: var(--ink-faint); }
.cuerpo { padding: 0 0 0.5rem; }
.cuerpo:empty { display: none; }

.subida { padding: 1rem 1.25rem; }
.barra { height: 10px; background: var(--bg); border-radius: 999px; overflow: hidden; }
.barra span { display: block; height: 100%; background: var(--accent); transition: width 0.2s; }
.subida-texto { margin: 0.6rem 0 0; font-size: 0.86rem; }
.ok { color: var(--success); font-weight: 600; }
.mal { color: var(--danger); font-weight: 600; }
.subida .nota { padding: 0.5rem 0 0; }
.rechazos { margin: 0.8rem 0 0; padding: 0; list-style: none; font-size: 0.84rem; display: flex; flex-direction: column; gap: 0.35rem; }
.rechazos .matricula { margin-right: 0.4rem; }
</style>
