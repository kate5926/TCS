<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2>{{ t('conductores.listado') }}</h2>
        <p class="sub">{{ t('comun.total', { n: conductores.length }) }}</p>
      </div>
      <div class="toolbar">
        <label class="buscador">
          <Icono nombre="buscar" :size="16" />
          <input v-model="busqueda" :placeholder="t('comun.buscar')" />
        </label>
        <button @click="abrirNuevo">
          <Icono nombre="mas" :size="17" />
          {{ t('conductores.addButton') }}
        </button>
      </div>
    </div>

    <p v-if="errorCarga" class="error error-carga">{{ errorCarga }}</p>

    <div v-else class="tabla-contenedor">
      <table v-if="filtrados.length">
        <thead>
          <tr>
            <th>{{ t('conductores.colNombre') }}</th>
            <th>{{ t('conductores.colDni') }}</th>
            <th>{{ t('conductores.colLicencia') }}</th>
            <th class="col-acciones">{{ t('comun.acciones') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in filtrados" :key="c.id" :class="{ bloqueada: bloqueadoPorOtro('conductores', c.id) }">
            <td>
              <div class="persona">
                <span class="avatar">{{ iniciales(c.nombre) }}</span>
                {{ c.nombre }}
              </div>
            </td>
            <td class="mono">{{ c.dni }}</td>
            <td class="mono">{{ c.numero_licencia }}</td>
            <td class="col-acciones">
              <span v-if="bloqueadoPorOtro('conductores', c.id)" class="en-edicion">
                <Icono nombre="candado" :size="14" />
                {{ t('bloqueo.enEdicionPor', { usuario: quienEdita('conductores', c.id) }) }}
              </span>
              <div v-else class="acciones">
                <button class="btn-icono" :title="t('conductores.editButton')" @click="abrirEditar(c)">
                  <Icono nombre="editar" :size="17" />
                </button>
                <button v-if="esAdmin" class="btn-icono peligro" :title="t('conductores.deleteButton')" @click="eliminar(c.id)">
                  <Icono nombre="eliminar" :size="17" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else class="vacio">
        <Icono nombre="usuario" :size="44" />
        <strong>{{ t('comun.sinRegistros') }}</strong>
        {{ busqueda ? t('comun.sinCoincidencias') : t('conductores.vacio') }}
      </div>
    </div>

    <Modal :open="mostrarModal" :title="editandoId ? t('conductores.modalEdit') : t('conductores.modalNew')" @close="cerrarModal">
      <form novalidate @submit.prevent="guardar">
        <div v-for="campo in CAMPOS" :key="campo.nombre" class="campo">
          <label :for="`campo-${campo.nombre}`">{{ t(campo.etiqueta) }}</label>
          <input
            :id="`campo-${campo.nombre}`"
            v-model="form[campo.nombre]"
            :placeholder="t(campo.placeholder)"
            :class="claseCampo(campo.nombre)"
            @blur="tocados[campo.nombre] = true"
          />
          <small v-if="mostrarError(campo.nombre)" class="campo-error">
            {{ t(errores[campo.nombre]) }}
          </small>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <div class="modal-pie">
          <button type="button" class="btn-ghost" @click="cerrarModal">{{ t('comun.cancelar') }}</button>
          <button type="submit" :disabled="hayErrores(errores)">
            {{ editandoId ? t('conductores.saveEdit') : t('conductores.saveNew') }}
          </button>
        </div>
      </form>
    </Modal>
  </section>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import api, { mensajeError } from '../services/api';
import Modal from '../components/Modal.vue';
import Icono from '../components/Icono.vue';
import {
  useTiempoReal, bloquearEdicion, liberarEdicion, bloqueadoPorOtro, quienEdita,
} from '../services/socket';
import { esAdmin } from '../services/sesion';
import { validarFormulario, hayErrores } from '../utils/validaciones';

const { t } = useI18n();

// Cada campo del formulario y la regla (regex) que lo valida.
const CAMPOS = [
  { nombre: 'nombre', regla: 'nombre', etiqueta: 'conductores.colNombre', placeholder: 'conductores.placeholderNombre' },
  { nombre: 'dni', regla: 'dni', etiqueta: 'conductores.colDni', placeholder: 'conductores.placeholderDni' },
  { nombre: 'numero_licencia', regla: 'licencia', etiqueta: 'conductores.colLicencia', placeholder: 'conductores.placeholderLicencia' },
];
const REGLAS = Object.fromEntries(CAMPOS.map((c) => [c.nombre, c.regla]));

const conductores = ref([]);
const busqueda = ref('');
const mostrarModal = ref(false);
const editandoId = ref(null);
const error = ref('');
const form = ref(vacio());
const tocados = reactive({});

// Filtro del buscador por nombre, DNI o licencia.
const filtrados = computed(() => {
  const texto = busqueda.value.trim().toLowerCase();
  if (!texto) return conductores.value;
  return conductores.value.filter((c) =>
    [c.nombre, c.dni, c.numero_licencia].some((v) => v.toLowerCase().includes(texto)));
});

// Iniciales para el avatar: "Juan Perez" -> "JP".
const iniciales = (nombre) => nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

// Se recalcula en cada tecla: validacion en vivo.
const errores = computed(() => validarFormulario(form.value, REGLAS));

function vacio() {
  return { nombre: '', dni: '', numero_licencia: '' };
}

// El error se muestra cuando el usuario ya escribio algo o salio del campo.
function mostrarError(campo) {
  return errores.value[campo] && (tocados[campo] || form.value[campo]);
}

function claseCampo(campo) {
  if (mostrarError(campo)) return 'invalido';
  return form.value[campo] ? 'valido' : '';
}

function reiniciarTocados() {
  for (const c of CAMPOS) tocados[c.nombre] = false;
}

const errorCarga = ref('');

async function cargar() {
  try {
    const { data } = await api.listarConductores();
    conductores.value = data;
    errorCarga.value = '';
  } catch (e) {
    // Se muestra el error en vez de una tabla vacia que confunde.
    errorCarga.value = e.response?.data?.error || t('comun.errorCarga');
  }
}

function abrirNuevo() {
  editandoId.value = null;
  form.value = vacio();
  reiniciarTocados();
  error.value = '';
  mostrarModal.value = true;
}

// Antes de editar se reserva el registro en el servidor (bloqueo de edicion).
async function abrirEditar(c) {
  if (!(await bloquearEdicion('conductores', c.id))) return;
  editandoId.value = c.id;
  form.value = { nombre: c.nombre, dni: c.dni, numero_licencia: c.numero_licencia };
  reiniciarTocados();
  error.value = '';
  mostrarModal.value = true;
}

// Al cerrar (guardar o cancelar) se libera el registro para los demas.
function cerrarModal() {
  if (editandoId.value) liberarEdicion('conductores', editandoId.value);
  mostrarModal.value = false;
}

async function guardar() {
  error.value = '';
  for (const c of CAMPOS) tocados[c.nombre] = true;
  if (hayErrores(errores.value)) return;
  try {
    if (editandoId.value) {
      await api.actualizarConductor(editandoId.value, form.value);
    } else {
      await api.crearConductor(form.value);
    }
    cerrarModal();
    await cargar();
  } catch (e) {
    error.value = e.response?.data?.error || t('conductores.errorGeneric');
  }
}

async function eliminar(id) {
  if (!confirm(t('conductores.confirmDelete'))) return;
  try {
    await api.eliminarConductor(id);
    await cargar();
  } catch (e) {
    // 403 sin permiso, 404 no existe o 423 en edicion: mensaje del servidor.
    alert(mensajeError(e, 'conductores.errorGeneric'));
  }
}

onMounted(cargar);

// Si otro usuario cambia algo, el servidor avisa por WebSocket y la tabla
// se recarga sola, sin presionar F5.
useTiempoReal('conductores:cambio', cargar);
</script>
