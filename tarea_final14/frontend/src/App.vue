<template>
  <!-- Pantalla publica (login): sin menu ni barra superior -->
  <router-view v-if="route.meta.publica" />

  <div v-else class="shell">
    <Sidebar />
    <div class="content">
      <header class="topbar">
        <div class="topbar-titulo">
          <p v-if="route.path !== '/'" class="migas">{{ t('breadcrumb.home') }} <span>/</span> {{ tituloActual }}</p>
          <h1>{{ tituloActual }}</h1>
        </div>
        <div class="topbar-acciones">
          <span
            class="en-linea"
            :class="{ desconectado: !estadoConexion.conectado }"
            :title="estadoConexion.nombresUsuarios.join(', ')"
          >
            <span class="punto"></span>
            {{ estadoConexion.conectado ? t('tiempoReal.conectados', { n: estadoConexion.usuarios }) : t('tiempoReal.sinConexion') }}
          </span>
          <label class="selector-idioma">
            <Icono nombre="idioma" :size="18" />
            <span class="sr-only">{{ t('idioma') }}</span>
            <select :value="locale" @change="cambiarIdioma($event.target.value)">
              <option v-for="idioma in IDIOMAS" :key="idioma.codigo" :value="idioma.codigo">
                {{ idioma.nombre }}
              </option>
            </select>
          </label>
          <div v-if="sesion.usuario" class="usuario-actual">
            <span class="avatar">{{ iniciales }}</span>
            <span class="usuario-datos">
              <strong>{{ sesion.usuario.nombre }}</strong>
              <small>@{{ sesion.usuario.usuario }} · {{ t(`auth.rol.${sesion.usuario.rol}`) }}</small>
            </span>
            <button class="btn-icono" :title="t('auth.cerrarSesion')" @click="cerrarSesion()">
              <Icono nombre="salir" :size="18" />
              <span class="sr-only">{{ t('auth.cerrarSesion') }}</span>
            </button>
          </div>
        </div>
      </header>
      <main class="page">
        <router-view />
      </main>
      <Notificaciones />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Sidebar from './components/Sidebar.vue';
import Icono from './components/Icono.vue';
import Notificaciones from './components/Notificaciones.vue';
import { estadoConexion } from './services/socket';
import { sesion } from './services/sesion';
import { cerrarSesion } from './services/auth';
import { IDIOMAS, guardarIdioma } from './i18n';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();

const tituloActual = computed(() => t(route.meta.tituloKey || 'nav.inicio'));

// Iniciales del usuario que inicio sesion (dato tomado del JWT).
const iniciales = computed(() => (sesion.usuario?.nombre || '?')
  .split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase());

// Cambia el idioma en vivo, lo recuerda en localStorage y actualiza el
// parametro ?lang= de la URL, para que se mantenga al recargar o compartir.
function cambiarIdioma(lang) {
  locale.value = lang;
  guardarIdioma(lang);
  router.replace({ query: { ...route.query, lang } });
}
</script>

<style>
:root {
  --bg: #F3F6FA;
  --surface: #FFFFFF;
  --ink: #0F2A44;
  --ink-soft: #5B6B7F;
  --ink-faint: #8A98A9;
  --line: #E3E9F0;
  --accent: #1D6FA5;
  --accent-dark: #155683;
  --accent-soft: #E8F1F9;
  --nav: #0C2238;
  --success: #1F8A5B;
  --success-soft: #E6F5EE;
  --warning: #B7791F;
  --warning-soft: #FDF4E3;
  --danger: #C2413A;
  --danger-soft: #FCECEB;
  --radius: 10px;
  --radius-sm: 7px;
  --shadow: 0 1px 2px rgba(15, 42, 68, 0.06), 0 4px 16px rgba(15, 42, 68, 0.06);
  --shadow-lg: 0 12px 40px rgba(15, 42, 68, 0.18);
}

* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14.5px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3 { margin: 0; font-weight: 700; letter-spacing: -0.01em; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}

/* ---------- Estructura ---------- */
.shell { display: flex; min-height: 100vh; }
.content { flex: 1; min-width: 0; display: flex; flex-direction: column; }

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 1.6rem 2rem 1.2rem;
  max-width: 1160px;
  width: 100%;
  margin: 0 auto;
}

.migas { margin: 0 0 0.2rem; font-size: 0.8rem; color: var(--ink-faint); }
.migas span { margin: 0 0.3rem; }
.topbar h1 { font-size: 1.6rem; }

.topbar-acciones { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }

.en-linea {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--success);
  background: var(--success-soft);
  border-radius: 999px;
}

.en-linea .punto {
  width: 8px; height: 8px; border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px rgba(31, 138, 91, 0.2);
  animation: latido 2s infinite;
}

.en-linea.desconectado { color: var(--danger); background: var(--danger-soft); }
.en-linea.desconectado .punto { animation: none; box-shadow: none; }

@keyframes latido {
  0%, 100% { box-shadow: 0 0 0 3px rgba(31, 138, 91, 0.2); }
  50% { box-shadow: 0 0 0 6px rgba(31, 138, 91, 0.05); }
}

.selector-idioma {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.3rem 0 0.7rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--ink-soft);
}

.selector-idioma select {
  border: none;
  background: transparent;
  padding: 0.4rem 0.4rem;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}

.selector-idioma select:focus { outline: none; }
.selector-idioma:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }

/* Usuario que inicio sesion */
.usuario-actual {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.25rem 0.3rem 0.25rem 0.3rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
}
.usuario-actual .avatar { width: 30px; height: 30px; font-size: 0.72rem; }
.usuario-datos { display: flex; flex-direction: column; line-height: 1.2; }
.usuario-datos strong { font-size: 0.82rem; }
.usuario-datos small { font-size: 0.72rem; color: var(--ink-faint); }
.usuario-actual .btn-icono { border-radius: 999px; }

.page { max-width: 1160px; width: 100%; margin: 0 auto; padding: 0 2rem 3rem; }

/* ---------- Tarjetas ---------- */
.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 1.1rem 1.25rem;
  border-bottom: 1px solid var(--line);
}

.card-head h2 { font-size: 1.05rem; }
.card-head .sub { margin: 0.1rem 0 0; color: var(--ink-faint); font-size: 0.82rem; }

.toolbar { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }

/* ---------- Formularios ---------- */
input, select, textarea {
  font: inherit;
  color: var(--ink);
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface);
  transition: border-color 0.15s, box-shadow 0.15s;
}

input:focus, select:focus, textarea:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

input::placeholder { color: var(--ink-faint); }

.buscador {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding-left: 0.7rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  color: var(--ink-faint);
  background: var(--surface);
}

.buscador:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.buscador input { border: none; box-shadow: none; padding-left: 0.2rem; width: 200px; }
.buscador input:focus { box-shadow: none; }

form { display: flex; flex-direction: column; gap: 1rem; }

.campo { display: flex; flex-direction: column; gap: 0.35rem; }
.campo label { font-size: 0.82rem; font-weight: 600; color: var(--ink-soft); }
.campo input.invalido, .campo select.invalido { border-color: var(--danger); background: var(--danger-soft); }
.campo input.invalido:focus, .campo select.invalido:focus { box-shadow: 0 0 0 3px rgba(194, 65, 58, 0.15); }
.campo input.valido, .campo select.valido { border-color: var(--success); }
.campo-error { color: var(--danger); font-size: 0.78rem; }

.error {
  margin: 0;
  padding: 0.65rem 0.8rem;
  color: var(--danger);
  background: var(--danger-soft);
  border-radius: var(--radius-sm);
  font-size: 0.85rem;
}

/* ---------- Botones ---------- */
button {
  font: inherit;
  font-weight: 600;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.6rem 1rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #fff;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.05s;
}

button:hover { background: var(--accent-dark); }
button:active { transform: translateY(1px); }
button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--accent-soft), 0 0 0 4px var(--accent); }
button:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
button:disabled:hover { background: var(--accent); }

button.btn-ghost { background: var(--surface); color: var(--ink-soft); border-color: var(--line); }
button.btn-ghost:hover { background: var(--bg); color: var(--ink); }

button.btn-icono {
  padding: 0.45rem;
  background: transparent;
  color: var(--ink-faint);
  border-color: transparent;
}

button.btn-icono:hover { background: var(--accent-soft); color: var(--accent); }
button.btn-icono.peligro:hover { background: var(--danger-soft); color: var(--danger); }

/* ---------- Tablas ---------- */
.tabla-contenedor { overflow-x: auto; }

table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }

th {
  text-align: left;
  padding: 0.7rem 1.25rem;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ink-faint);
  background: #F8FAFC;
  border-bottom: 1px solid var(--line);
}

td { padding: 0.75rem 1.25rem; border-bottom: 1px solid var(--line); vertical-align: middle; }
tbody tr { transition: background 0.12s; }
tbody tr:hover { background: #F8FBFE; }
tbody tr:last-child td { border-bottom: none; }

.col-acciones { width: 1%; white-space: nowrap; text-align: right; }

/* Fila que otro usuario esta editando (bloqueo de edicion) */
tr.bloqueada td { background: var(--warning-soft); }
tr.bloqueada:hover td { background: var(--warning-soft); }
.en-edicion {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--warning);
}
.acciones { display: inline-flex; gap: 0.2rem; }

/* Placa con estilo de matricula */
.matricula {
  display: inline-block;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  padding: 0.2rem 0.6rem;
  color: var(--ink);
  background: #fff;
  border: 1.5px solid var(--ink);
  border-top-width: 4px;
  border-top-color: var(--accent);
  border-radius: 5px;
}

.pastilla {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  font-size: 0.78rem;
  font-weight: 600;
  border-radius: 999px;
}

.pastilla::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.pastilla.tracto { color: var(--accent); background: var(--accent-soft); }
.pastilla.carreta { color: #6B46C1; background: #F0EBFB; }

.persona { display: flex; align-items: center; gap: 0.7rem; font-weight: 600; }

.avatar {
  width: 34px; height: 34px;
  display: grid; place-items: center;
  border-radius: 50%;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-dark);
  background: var(--accent-soft);
}

.mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.85rem; color: var(--ink-soft); }

/* Estado vacio */
.error-carga { margin: 1.25rem; }

.vacio { padding: 3rem 1rem; text-align: center; color: var(--ink-faint); }
.vacio .icono { margin: 0 auto 0.75rem; color: var(--line); }
.vacio strong { display: block; color: var(--ink-soft); margin-bottom: 0.2rem; }

@media (max-width: 800px) {
  .shell { flex-direction: column; }
  .card-head .toolbar { width: 100%; }
  .card-head .buscador { flex: 1; }
  .card-head .buscador input { width: 100%; min-width: 0; }
  .topbar { padding: 1.2rem 1rem 1rem; }
  .page { padding: 0 1rem 2rem; }
  th, td { padding-left: 0.8rem; padding-right: 0.8rem; }
}
</style>
