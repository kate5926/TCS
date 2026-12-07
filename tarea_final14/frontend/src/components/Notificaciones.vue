<template>
  <TransitionGroup tag="div" name="aviso" class="notificaciones" aria-live="polite">
    <div v-for="n in avisos" :key="n.id" class="aviso" :class="n.accion">
      <span class="aviso-icono">
        <Icono :nombre="ICONOS[n.accion]" :size="16" />
      </span>
      <div class="aviso-texto">
        <strong>{{ t('tiempoReal.titulo') }}</strong>
        <span>{{ n.texto }}</span>
      </div>
    </div>
  </TransitionGroup>
</template>

<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from './Icono.vue';
import { useTiempoReal } from '../services/socket';

const { t } = useI18n();
const avisos = ref([]);
let siguienteId = 0;

const ICONOS = { creado: 'mas', actualizado: 'editar', eliminado: 'eliminar' };

// Muestra un aviso durante 4 segundos.
function mostrar(accion, texto) {
  const id = siguienteId++;
  // Maximo 3 avisos a la vez (por ejemplo, cuando otro usuario importa un CSV).
  avisos.value = [...avisos.value.slice(-2), { id, accion, texto }];
  setTimeout(() => {
    avisos.value = avisos.value.filter((a) => a.id !== id);
  }, 4000);
}

// Los avisos se escuchan en toda la app, en cualquier pantalla.
useTiempoReal('placas:cambio', ({ accion, dato }) => {
  mostrar(accion, t(`tiempoReal.placa.${accion}`, { placa: dato.placa }));
});

useTiempoReal('conductores:cambio', ({ accion, dato }) => {
  mostrar(accion, t(`tiempoReal.conductor.${accion}`, { nombre: dato.nombre }));
});
</script>

<style scoped>
.notificaciones {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  z-index: 100;
  width: min(340px, calc(100vw - 2rem));
}

.aviso {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.85rem 1rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: var(--shadow-lg);
}

.aviso-icono {
  width: 30px; height: 30px;
  display: grid; place-items: center;
  border-radius: 8px;
  color: var(--accent);
  background: var(--accent-soft);
  flex-shrink: 0;
}

.aviso.creado .aviso-icono { color: var(--success); background: var(--success-soft); }
.aviso.eliminado .aviso-icono { color: var(--danger); background: var(--danger-soft); }

.aviso-texto { display: flex; flex-direction: column; font-size: 0.86rem; line-height: 1.35; }
.aviso-texto strong { font-size: 0.78rem; color: var(--ink-faint); font-weight: 600; margin-bottom: 0.1rem; }

.aviso-enter-active, .aviso-leave-active { transition: all 0.25s ease; }
.aviso-enter-from { opacity: 0; transform: translateX(30px); }
.aviso-leave-to { opacity: 0; transform: translateX(30px); }
</style>
