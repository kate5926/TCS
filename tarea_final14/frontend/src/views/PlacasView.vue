<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2>{{ t('placas.listado') }}</h2>
        <p class="sub">{{ t('comun.total', { n: placas.length }) }}</p>
      </div>
      <div class="toolbar">
        <label class="buscador">
          <Icono nombre="buscar" :size="16" />
          <input v-model="busqueda" :placeholder="t('comun.buscar')" />
        </label>
        <button @click="abrirNuevo">
          <Icono nombre="mas" :size="17" />
          {{ t('placas.addButton') }}
        </button>
      </div>
    </div>

    <p v-if="errorCarga" class="error error-carga">{{ errorCarga }}</p>

    <div v-else class="tabla-contenedor">
      <table v-if="filtradas.length">
        <thead>
          <tr>
            <th>{{ t('placas.colPlaca') }}</th>
            <th>{{ t('placas.colCategoria') }}</th>
            <th class="col-acciones">{{ t('comun.acciones') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in filtradas" :key="p.id" :class="{ bloqueada: bloqueadoPorOtro('placas', p.id) }">
            <td><span class="matricula">{{ p.placa }}</span></td>
            <td>
              <span class="pastilla" :class="p.categoria">
                {{ t(p.categoria === 'tracto' ? 'placas.categoriaTracto' : 'placas.categoriaCarreta') }}
              </span>
            </td>
            <td class="col-acciones">
              <span v-if="bloqueadoPorOtro('placas', p.id)" class="en-edicion">
                <Icono nombre="candado" :size="14" />
                {{ t('bloqueo.enEdicionPor', { usuario: quienEdita('placas', p.id) }) }}
              </span>
              <div v-else class="acciones">
                <button class="btn-icono" :title="t('placas.editButton')" @click="abrirEditar(p)">
                  <Icono nombre="editar" :size="17" />
                </button>
                <button v-if="esAdmin" class="btn-icono peligro" :title="t('placas.deleteButton')" @click="eliminar(p.id)">
                  <Icono nombre="eliminar" :size="17" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else class="vacio">
        <Icono nombre="camion" :size="44" />
        <strong>{{ t('comun.sinRegistros') }}</strong>
        {{ busqueda ? t('comun.sinCoincidencias') : t('placas.vacio') }}
      </div>
    </div>

    <Modal :open="mostrarModal" :title="editandoId ? t('placas.modalEdit') : t('placas.modalNew')" @close="cerrarModal">
      <form novalidate @submit.prevent="guardar">
        <div class="campo">
          <label for="campo-placa">{{ t('placas.colPlaca') }}</label>
          <input
            id="campo-placa"
            v-model="form.placa"
            :placeholder="t('placas.placeholderPlaca')"
            :class="claseCampo('placa')"
            @blur="tocados.placa = true"
          />
          <small v-if="mostrarError('placa')" class="campo-error">{{ t(errores.placa) }}</small>
        </div>
        <div class="campo">
          <label for="campo-categoria">{{ t('placas.colCategoria') }}</label>
          <select
            id="campo-categoria"
            v-model="form.categoria"
            :class="claseCampo('categoria')"
            @blur="tocados.categoria = true"
          >
            <option disabled value="">{{ t('placas.categoriaLabel') }}</option>
            <option value="tracto">{{ t('placas.categoriaTracto') }}</option>
            <option value="carreta">{{ t('placas.categoriaCarreta') }}</option>
          </select>
          <small v-if="mostrarError('categoria')" class="campo-error">{{ t(errores.categoria) }}</small>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <div class="modal-pie">
          <button type="button" class="btn-ghost" @click="cerrarModal">{{ t('comun.cancelar') }}</button>
          <button type="submit" :disabled="hayErrores(errores)">
            {{ editandoId ? t('placas.saveEdit') : t('placas.saveNew') }}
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
import { validarCampo, hayErrores } from '../utils/validaciones';

const { t } = useI18n();

const placas = ref([]);
const busqueda = ref('');
const mostrarModal = ref(false);
const editandoId = ref(null);
const error = ref('');
const form = ref(vacio());
const tocados = reactive({ placa: false, categoria: false });

// Filtro del buscador (no distingue mayusculas ni el guion).
const filtradas = computed(() => {
  const texto = busqueda.value.trim().toUpperCase().replace('-', '');
  if (!texto) return placas.value;
  return placas.value.filter((p) => p.placa.toUpperCase().replace('-', '').includes(texto));
});

// La placa se valida con regex; la categoria solo debe estar seleccionada.
const errores = computed(() => ({
  placa: validarCampo('placa', form.value.placa),
  categoria: form.value.categoria ? '' : 'validacion.categoria',
}));

function vacio() {
  return { placa: '', categoria: '' };
}

function mostrarError(campo) {
  return errores.value[campo] && (tocados[campo] || form.value[campo]);
}

function claseCampo(campo) {
  if (mostrarError(campo)) return 'invalido';
  return form.value[campo] ? 'valido' : '';
}

function reiniciarTocados() {
  tocados.placa = false;
  tocados.categoria = false;
}

const errorCarga = ref('');

async function cargar() {
  try {
    const { data } = await api.listarPlacas();
    placas.value = data;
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
async function abrirEditar(p) {
  if (!(await bloquearEdicion('placas', p.id))) return;
  editandoId.value = p.id;
  form.value = { placa: p.placa, categoria: p.categoria };
  reiniciarTocados();
  error.value = '';
  mostrarModal.value = true;
}

// Al cerrar (guardar o cancelar) se libera el registro para los demas.
function cerrarModal() {
  if (editandoId.value) liberarEdicion('placas', editandoId.value);
  mostrarModal.value = false;
}

async function guardar() {
  error.value = '';
  tocados.placa = true;
  tocados.categoria = true;
  if (hayErrores(errores.value)) return;
  try {
    if (editandoId.value) {
      await api.actualizarPlaca(editandoId.value, form.value);
    } else {
      await api.crearPlaca(form.value);
    }
    cerrarModal();
    await cargar();
  } catch (e) {
    error.value = e.response?.data?.error || t('placas.errorGeneric');
  }
}

async function eliminar(id) {
  if (!confirm(t('placas.confirmDelete'))) return;
  try {
    await api.eliminarPlaca(id);
    await cargar();
  } catch (e) {
    // 403 sin permiso, 404 no existe o 423 en edicion: mensaje del servidor.
    alert(mensajeError(e, 'placas.errorGeneric'));
  }
}

onMounted(cargar);

// Si otro usuario cambia algo, el servidor avisa por WebSocket y la tabla
// se recarga sola, sin presionar F5.
useTiempoReal('placas:cambio', cargar);
</script>
