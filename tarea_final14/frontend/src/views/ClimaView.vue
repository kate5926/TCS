<template>
  <section>
    <div class="clima-cabecera">
      <p class="fuente">{{ t('clima.descripcion') }}</p>
      <button class="btn-ghost" :disabled="cargando" @click="cargar">
        <Icono nombre="actualizar" :size="16" :class="{ girando: cargando }" />
        {{ cargando ? t('clima.cargando') : t('clima.actualizar') }}
      </button>
    </div>

    <p v-if="error" class="error">{{ t('clima.error') }}</p>

    <div v-else class="clima-grid">
      <article v-for="c in clima" :key="c.ciudad" class="card clima-card" :class="tono(c.codigo)">
        <div class="clima-arriba">
          <div>
            <h3>{{ c.ciudad }}</h3>
            <p class="clima-estado">{{ t(describirCodigo(c.codigo)) }}</p>
          </div>
          <span class="clima-icono"><Icono :nombre="ICONO_TONO[tono(c.codigo)]" :size="22" /></span>
        </div>
        <p class="clima-temp">{{ Math.round(c.temperatura) }}<span>°C</span></p>
        <div class="clima-datos">
          <span><Icono nombre="gota" :size="15" /> {{ t('clima.humedad') }} <strong>{{ c.humedad }}%</strong></span>
          <span><Icono nombre="viento" :size="15" /> {{ t('clima.viento') }} <strong>{{ c.viento }} km/h</strong></span>
        </div>
      </article>
    </div>

    <p v-if="actualizado" class="fuente pie">
      {{ t('clima.actualizado', { hora: actualizado }) }} ·
      <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>
    </p>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from '../components/Icono.vue';
import { obtenerClimaActual, describirCodigo } from '../services/climaService';

const { t } = useI18n();

const clima = ref([]);
const cargando = ref(false);
const error = ref(false);
const actualizado = ref('');

const ICONO_TONO = { soleado: 'sol', nublado: 'nube', lluvioso: 'lluvia' };

// Color de la tarjeta segun el clima: despejado, nublado o lluvioso.
function tono(codigo) {
  if (codigo === 0) return 'soleado';
  if (codigo <= 48) return 'nublado';
  return 'lluvioso';
}

async function cargar() {
  cargando.value = true;
  error.value = false;
  try {
    clima.value = await obtenerClimaActual();
    actualizado.value = clima.value[0]?.hora.replace('T', ' ') || '';
  } catch {
    error.value = true;
  } finally {
    cargando.value = false;
  }
}

onMounted(cargar);
</script>

<style scoped>
.clima-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.1rem;
}

.fuente { color: var(--ink-soft); font-size: 0.88rem; margin: 0; max-width: 640px; }
.fuente a { color: var(--accent); font-weight: 600; }
.pie { margin-top: 1.1rem; font-size: 0.8rem; color: var(--ink-faint); }

.clima-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 1rem;
}

.clima-card { padding: 1.1rem 1.2rem; position: relative; overflow: hidden; }

.clima-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 4px;
  background: var(--accent);
}

.clima-card.soleado::before { background: linear-gradient(90deg, #F2B33D, #F28C38); }
.clima-card.nublado::before { background: linear-gradient(90deg, #8FA3B8, #5B6B7F); }
.clima-card.lluvioso::before { background: linear-gradient(90deg, #2B8BD0, #1D6FA5); }

.clima-arriba { display: flex; justify-content: space-between; align-items: flex-start; }
.clima-arriba h3 { font-size: 1rem; }

.clima-icono {
  width: 40px; height: 40px;
  display: grid; place-items: center;
  border-radius: 10px;
  color: var(--accent);
  background: var(--accent-soft);
}

.soleado .clima-icono { color: #D9822B; background: #FDF1E3; }
.nublado .clima-icono { color: var(--ink-soft); background: #EEF2F6; }

.clima-estado { margin: 0.1rem 0 0; color: var(--ink-soft); font-size: 0.85rem; }

.clima-temp { font-size: 2.4rem; font-weight: 700; letter-spacing: -0.03em; margin: 0.6rem 0 0.8rem; line-height: 1; }
.clima-temp span { font-size: 1.1rem; font-weight: 600; color: var(--ink-faint); margin-left: 0.15rem; }

.clima-datos {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--line);
  font-size: 0.82rem;
  color: var(--ink-soft);
}

.clima-datos span { display: flex; align-items: center; gap: 0.4rem; }
.clima-datos strong { margin-left: auto; color: var(--ink); }

.girando { animation: girar 0.9s linear infinite; }
@keyframes girar { to { transform: rotate(360deg); } }
</style>
