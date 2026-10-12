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
import { reactive, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from '../components/Icono.vue';
import api from '../services/api';
import { estadoConexion, useTiempoReal } from '../services/socket';

const { t } = useI18n();

const modulos = [
  { to: '/placas', icono: 'camion', color: 'azul', titulo: 'nav.placas', descripcion: 'home.placasDesc' },
  { to: '/conductores', icono: 'usuario', color: 'violeta', titulo: 'nav.conductores', descripcion: 'home.conductoresDesc' },
  { to: '/clima', icono: 'nube', color: 'naranja', titulo: 'nav.clima', descripcion: 'home.climaDesc' },
];

const totales = reactive({ placas: null, conductores: null });

async function cargarTotales() {
  try {
    const [placas, conductores] = await Promise.all([api.listarPlacas(), api.listarConductores()]);
    totales.placas = placas.data.length;
    totales.conductores = conductores.data.length;
  } catch {
    // Si el backend esta apagado, los contadores quedan en "–".
  }
}

onMounted(cargarTotales);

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
}
</style>
