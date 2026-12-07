<template>
  <section class="inicio">
    <div class="bienvenida">
      <div>
        <h2>{{ t('home.titulo') }}</h2>
        <p>{{ t('home.subtitulo') }}</p>
      </div>
      <div class="bienvenida-adorno"><Icono nombre="camion" :size="64" /></div>
    </div>

    <div class="estadisticas">
      <div class="card stat">
        <span class="stat-icono azul"><Icono nombre="camion" :size="20" /></span>
        <div>
          <p class="stat-valor">{{ totales.placas ?? '–' }}</p>
          <p class="stat-etiqueta">{{ t('home.totalPlacas') }}</p>
        </div>
      </div>
      <div class="card stat">
        <span class="stat-icono violeta"><Icono nombre="usuario" :size="20" /></span>
        <div>
          <p class="stat-valor">{{ totales.conductores ?? '–' }}</p>
          <p class="stat-etiqueta">{{ t('home.totalConductores') }}</p>
        </div>
      </div>
      <div class="card stat">
        <span class="stat-icono verde"><Icono nombre="campana" :size="20" /></span>
        <div>
          <p class="stat-valor">{{ estadoConexion.usuarios }}</p>
          <p class="stat-etiqueta">{{ t('home.enLinea') }}</p>
        </div>
      </div>
    </div>

    <h3 class="titulo-seccion">{{ t('home.llamadas') }}</h3>
    <div class="card llamadas">
      <div class="card-head">
        <div>
          <h2>{{ t('home.llamadasTitulo') }}</h2>
          <p class="sub">{{ cargaTotalMs ? t('home.llamadasResumen', { n: llamadas.length, ms: cargaTotalMs }) : t('clima.cargando') }}</p>
        </div>
        <button class="btn-ghost" :disabled="cargando" @click="cargarPanel">
          <Icono nombre="actualizar" :size="16" />
          {{ t('clima.actualizar') }}
        </button>
      </div>
      <ul>
        <li v-for="l in llamadas" :key="l.nombre">
          <span class="metodo">GET</span>
          <span class="mono ruta">{{ l.ruta }}</span>
          <span class="llamada-estado" :class="l.estado">{{ t(`home.estadoLlamada.${l.estado}`) }}</span>
          <span class="mono tiempo">{{ l.ms != null ? `${l.ms} ms` : '' }}</span>
          <span class="dato">{{ l.resumen }}</span>
        </li>
      </ul>
    </div>

    <h3 class="titulo-seccion">{{ t('home.modulos') }}</h3>
    <div class="modulos">
      <router-link v-for="m in modulos" :key="m.to" :to="m.to" class="card modulo">
        <span class="modulo-icono" :class="m.color"><Icono :nombre="m.icono" :size="22" /></span>
        <strong>{{ t(m.titulo) }}</strong>
        <p>{{ t(m.descripcion) }}</p>
        <span class="modulo-ir">{{ t('home.abrir') }} <Icono nombre="flecha" :size="16" /></span>
      </router-link>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from '../components/Icono.vue';
import api, { mensajeError } from '../services/api';
import { obtenerClimaActual, CIUDADES } from '../services/climaService';
import { estadoConexion, useTiempoReal } from '../services/socket';

const { t } = useI18n();

const modulos = [
  { to: '/placas', icono: 'camion', color: 'azul', titulo: 'nav.placas', descripcion: 'home.placasDesc' },
  { to: '/importar', icono: 'archivo', color: 'verde', titulo: 'nav.importar', descripcion: 'home.importarDesc' },
  { to: '/conductores', icono: 'usuario', color: 'violeta', titulo: 'nav.conductores', descripcion: 'home.conductoresDesc' },
  { to: '/clima', icono: 'nube', color: 'naranja', titulo: 'nav.clima', descripcion: 'home.climaDesc' },
];

const totales = reactive({ placas: null, conductores: null });

// ---------- Llamadas asincronas en paralelo ----------
// El panel necesita datos de 4 servicios. En lugar de pedirlos uno tras
// otro, se lanzan las 4 peticiones a la vez y se espera a todas con
// Promise.allSettled: si una falla (por ejemplo, el clima sin internet),
// las demas igual se muestran.
const llamadas = ref([]);
const cargando = ref(false);
const cargaTotalMs = ref(0);

// Mide cuanto tarda cada llamada.
async function medir(peticion) {
  const inicio = performance.now();
  const valor = await peticion();
  return { valor, ms: Math.round(performance.now() - inicio) };
}

async function cargarPanel() {
  cargando.value = true;
  cargaTotalMs.value = 0;
  const definicion = [
    { nombre: 'placas', ruta: '/api/placas', peticion: api.listarPlacas,
      resumen: ({ data }) => t('comun.total', { n: data.length }) },
    { nombre: 'conductores', ruta: '/api/conductores', peticion: api.listarConductores,
      resumen: ({ data }) => t('comun.total', { n: data.length }) },
    { nombre: 'perfil', ruta: '/api/auth/perfil', peticion: api.perfil,
      resumen: ({ data }) => `${data.nombre} · ${t(`auth.rol.${data.rol}`)}` },
    { nombre: 'clima', ruta: 'open-meteo.com /forecast', peticion: () => obtenerClimaActual(CIUDADES.slice(0, 1)),
      resumen: ([lima]) => `${lima.ciudad}: ${Math.round(lima.temperatura)} °C` },
  ];
  llamadas.value = definicion.map((d) => ({ nombre: d.nombre, ruta: d.ruta, estado: 'pendiente', ms: null, resumen: '' }));

  const inicio = performance.now();
  const resultados = await Promise.allSettled(definicion.map((d) => medir(d.peticion)));
  cargaTotalMs.value = Math.round(performance.now() - inicio);

  resultados.forEach((r, i) => {
    const fila = llamadas.value[i];
    if (r.status === 'fulfilled') {
      Object.assign(fila, { estado: 'ok', ms: r.value.ms, resumen: definicion[i].resumen(r.value.valor) });
    } else {
      Object.assign(fila, { estado: 'error', resumen: mensajeError(r.reason, 'comun.errorCarga') });
    }
  });

  const [placas, conductores] = resultados;
  if (placas.status === 'fulfilled') totales.placas = placas.value.valor.data.length;
  if (conductores.status === 'fulfilled') totales.conductores = conductores.value.valor.data.length;
  cargando.value = false;
}

// Solo los contadores, cuando otro usuario cambia algo (aviso por WebSocket).
async function cargarTotales() {
  try {
    const [placas, conductores] = await Promise.all([api.listarPlacas(), api.listarConductores()]);
    totales.placas = placas.data.length;
    totales.conductores = conductores.data.length;
  } catch {
    // Si el backend esta apagado, los contadores quedan como estaban.
  }
}

onMounted(cargarPanel);

// Los contadores tambien se actualizan en tiempo real.
useTiempoReal('placas:cambio', cargarTotales);
useTiempoReal('conductores:cambio', cargarTotales);
</script>

<style scoped>
.bienvenida {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1.6rem 1.8rem;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(120deg, #0C2238 0%, #155683 55%, #1D6FA5 100%);
  box-shadow: var(--shadow);
  overflow: hidden;
}

.bienvenida h2 { font-size: 1.35rem; }
.bienvenida p { margin: 0.35rem 0 0; color: #C9DDEE; max-width: 520px; }
.bienvenida-adorno { color: rgba(255, 255, 255, 0.18); }

.estadisticas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin: 1.25rem 0 2rem;
}

.stat { display: flex; align-items: center; gap: 0.9rem; padding: 1.1rem 1.2rem; }
.stat-valor { margin: 0; font-size: 1.6rem; font-weight: 700; line-height: 1.1; }
.stat-etiqueta { margin: 0.1rem 0 0; font-size: 0.82rem; color: var(--ink-faint); }

.stat-icono, .modulo-icono {
  width: 44px; height: 44px;
  display: grid; place-items: center;
  border-radius: 12px;
}

.azul { color: var(--accent); background: var(--accent-soft); }
.violeta { color: #6B46C1; background: #F0EBFB; }
.verde { color: var(--success); background: var(--success-soft); }
.naranja { color: #D9822B; background: #FDF1E3; }

.llamadas { margin-bottom: 2rem; }
.llamadas ul { list-style: none; margin: 0; padding: 0; }
.llamadas li {
  display: grid;
  grid-template-columns: auto minmax(150px, 1fr) auto 70px minmax(140px, 1.3fr);
  align-items: center;
  gap: 0.8rem;
  padding: 0.7rem 1.25rem;
  border-bottom: 1px solid var(--line);
  font-size: 0.86rem;
}
.llamadas li:last-child { border-bottom: none; }
.metodo { font-size: 0.7rem; font-weight: 700; color: var(--accent); background: var(--accent-soft); padding: 0.15rem 0.45rem; border-radius: 5px; }
.ruta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tiempo { text-align: right; }
.dato { color: var(--ink-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.llamada-estado { font-size: 0.75rem; font-weight: 600; padding: 0.15rem 0.55rem; border-radius: 999px; }
.llamada-estado.pendiente { color: var(--ink-faint); background: var(--bg); }
.llamada-estado.ok { color: var(--success); background: var(--success-soft); }
.llamada-estado.error { color: var(--danger); background: var(--danger-soft); }

.titulo-seccion {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-faint);
  margin-bottom: 0.8rem;
}

.modulos { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1rem; }

.modulo {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1.3rem;
  text-decoration: none;
  color: var(--ink);
  transition: transform 0.15s, box-shadow 0.15s, border-color 0.15s;
}

.modulo:hover { transform: translateY(-2px); border-color: #C9DCEC; box-shadow: var(--shadow-lg); }
.modulo strong { font-size: 1rem; margin-top: 0.3rem; }
.modulo p { margin: 0; color: var(--ink-soft); font-size: 0.86rem; flex: 1; }

.modulo-ir {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.4rem;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--accent);
}

.modulo:hover .modulo-ir { gap: 0.55rem; }
.modulo-ir { transition: gap 0.15s; }

@media (max-width: 600px) {
  .bienvenida-adorno { display: none; }
  .llamadas li { grid-template-columns: auto 1fr auto; }
  .llamadas .tiempo, .llamadas .dato { grid-column: 2 / -1; text-align: left; }
}
</style>
