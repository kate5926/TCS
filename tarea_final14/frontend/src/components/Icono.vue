<template>
  <svg
    class="icono"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="TRAZOS[nombre]" />
  </svg>
</template>

<script setup>
// Iconos de linea dibujados con SVG (sin emojis ni librerias externas).
defineProps({
  nombre: { type: String, required: true },
  size: { type: [Number, String], default: 20 },
});

const TRAZOS = {
  inicio: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  camion: 'M2 6h12v10H2z M14 9h4l3 3.5V16h-7 M5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M15.5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 1v2 M12 21v2 M4.2 4.2l1.4 1.4 M18.4 18.4l1.4 1.4 M1 12h2 M21 12h2 M4.2 19.8l1.4-1.4 M18.4 5.6l1.4-1.4',
  lluvia: 'M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 6.5 4.5 4.5 0 0 0 7 15z M8 19l-1 2 M12 19l-1 2 M16 19l-1 2',
  candado: 'M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4',
  nube: 'M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.5 4.5 4.5 0 0 0 7 18z',
  mas: 'M12 5v14 M5 12h14',
  editar: 'M4 20h4L19 9l-4-4L4 16z M14 6l4 4',
  eliminar: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  cerrar: 'M6 6l12 12 M18 6 6 18',
  actualizar: 'M20 12a8 8 0 1 1-2.34-5.66 M20 4v5h-5',
  idioma: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
  flecha: 'M5 12h14 M13 6l6 6-6 6',
  gota: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  viento: 'M3 8h11a3 3 0 1 0-3-3 M3 12h15a3 3 0 1 1-3 3 M3 16h8',
  campana: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10 21h4',
  caja: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  salir: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4 M10 16l-4-4 4-4 M6 12h10',
  archivo: 'M6 2h8l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M14 2v5h5 M9 13h6 M9 17h6',
  subir: 'M12 16V4 M7 9l5-5 5 5 M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  llave: 'M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7z',
};
</script>

<style scoped>
.icono { flex-shrink: 0; display: block; }
</style>
