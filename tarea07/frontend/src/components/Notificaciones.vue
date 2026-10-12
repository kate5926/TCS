<template>
  <div class="notificaciones" aria-live="polite">
    <div v-for="n in avisos" :key="n.id" class="aviso" :class="n.accion">
      {{ n.texto }}
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useTiempoReal } from '../services/socket';

const { t } = useI18n();
const avisos = ref([]);
let siguienteId = 0;

// Muestra un aviso durante 4 segundos.
function mostrar(accion, texto) {
  const id = siguienteId++;
  avisos.value.push({ id, accion, texto });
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
  right: 1rem;
  bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  z-index: 100;
  max-width: min(320px, calc(100vw - 2rem));
}

.aviso {
  background: var(--surface);
  border: 1px solid var(--line);
  border-left: 4px solid var(--accent);
  padding: 0.7rem 0.9rem;
  font-size: 0.9rem;
  box-shadow: 0 4px 12px rgba(11, 61, 102, 0.12);
}

.aviso.creado { border-left-color: #2E8B57; }
.aviso.eliminado { border-left-color: var(--danger); }
</style>
