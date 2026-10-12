<template>
  <Transition name="modal">
    <div v-if="open" class="modal-backdrop" @click.self="$emit('close')">
      <div class="modal-box" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>{{ title }}</h3>
          <button class="btn-icono" @click="$emit('close')" :aria-label="t('comun.cerrar')">
            <Icono nombre="cerrar" :size="18" />
          </button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import Icono from './Icono.vue';

defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '' },
});
defineEmits(['close']);

const { t } = useI18n();
</script>

<style>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(12, 34, 56, 0.5);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 6vh 1rem;
  z-index: 50;
}

.modal-box {
  background: var(--surface);
  width: 100%;
  max-width: 480px;
  border-radius: 14px;
  box-shadow: var(--shadow-lg);
  max-height: 88vh;
  overflow-y: auto;
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.1rem 1.25rem;
  border-bottom: 1px solid var(--line);
}

.modal-head h3 { font-size: 1.05rem; }
.modal-body { padding: 1.25rem; }

.modal-pie { display: flex; justify-content: flex-end; gap: 0.6rem; margin-top: 0.4rem; }

.modal-enter-active, .modal-leave-active { transition: opacity 0.18s; }
.modal-enter-active .modal-box, .modal-leave-active .modal-box { transition: transform 0.18s; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from .modal-box, .modal-leave-to .modal-box { transform: translateY(12px) scale(0.98); }
</style>
