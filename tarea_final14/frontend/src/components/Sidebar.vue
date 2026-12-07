<template>
  <nav class="sidebar">
    <router-link to="/" class="marca">
      <span class="marca-logo"><Icono nombre="camion" :size="20" /></span>
      <span class="marca-texto">
        <strong>{{ t('app.nombre') }}</strong>
        <small>{{ t('app.lema') }}</small>
      </span>
    </router-link>

    <p class="seccion">{{ t('app.menu') }}</p>
    <ul>
      <li v-for="item in items" :key="item.to">
        <router-link
          :to="item.to"
          class="sidebar-item"
          :class="{ 'is-active': esActivo(item.to) }"
        >
          <Icono :nombre="item.icono" :size="19" />
          <span>{{ item.label }}</span>
        </router-link>
      </li>
    </ul>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Icono from './Icono.vue';

const { t } = useI18n();
const route = useRoute();

const items = computed(() => [
  { to: '/', icono: 'inicio', label: t('nav.inicio') },
  { to: '/placas', icono: 'camion', label: t('nav.placas') },
  { to: '/importar', icono: 'archivo', label: t('nav.importar') },
  { to: '/conductores', icono: 'usuario', label: t('nav.conductores') },
  { to: '/clima', icono: 'nube', label: t('nav.clima') },
]);

// Inicio solo se marca en "/" exacto; los demas por prefijo.
const esActivo = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to));
</script>

<style scoped>
.sidebar {
  width: 264px;
  flex-shrink: 0;
  min-height: 100vh;
  padding: 1.25rem 0.9rem;
  background: var(--nav);
  color: #C9D6E3;
  position: sticky;
  top: 0;
  align-self: flex-start;
}

.marca {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.3rem 0.5rem 1.4rem;
  text-decoration: none;
  color: #fff;
}

.marca-logo {
  width: 38px; height: 38px;
  display: grid; place-items: center;
  border-radius: 10px;
  background: linear-gradient(135deg, #2B8BD0, var(--accent));
  box-shadow: 0 4px 12px rgba(29, 111, 165, 0.45);
}

.marca-texto { display: flex; flex-direction: column; line-height: 1.2; }
.marca-texto strong { font-size: 0.95rem; }
.marca-texto small { font-size: 0.72rem; color: #8FA3B8; }

.seccion {
  margin: 0 0 0.4rem;
  padding: 0 0.6rem;
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #6E8399;
}

ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.15rem; }

.sidebar-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0.7rem;
  border-radius: 8px;
  color: #B7C6D6;
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 500;
  transition: background 0.15s, color 0.15s;
}

.sidebar-item:hover { color: #fff; background: rgba(255, 255, 255, 0.06); }

.sidebar-item.is-active {
  color: #fff;
  background: var(--accent);
  box-shadow: 0 4px 12px rgba(29, 111, 165, 0.35);
}

@media (max-width: 800px) {
  .sidebar {
    width: 100%;
    max-width: 100vw;
    align-self: stretch;
    min-height: auto;
    position: static;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 0.75rem;
    overflow-x: auto;
  }
  .marca { padding: 0; }
  .marca-texto, .seccion { display: none; }
  ul { flex-direction: row; }
  .sidebar-item { white-space: nowrap; padding: 0.5rem 0.7rem; }
}
</style>
