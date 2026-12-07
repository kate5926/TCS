<template>
  <div class="login">
    <div class="login-marca">
      <span class="marca-logo"><Icono nombre="camion" :size="26" /></span>
      <div>
        <strong>{{ t('app.nombre') }}</strong>
        <small>{{ t('app.lema') }}</small>
      </div>
      <label class="selector-idioma">
        <Icono nombre="idioma" :size="18" />
        <span class="sr-only">{{ t('idioma') }}</span>
        <select :value="locale" @change="cambiarIdioma($event.target.value)">
          <option v-for="idioma in IDIOMAS" :key="idioma.codigo" :value="idioma.codigo">{{ idioma.nombre }}</option>
        </select>
      </label>
    </div>

    <div class="card login-caja">
      <div class="pestanas" role="tablist">
        <button type="button" role="tab" :class="{ activa: modo === 'login' }" @click="cambiarModo('login')">
          {{ t('auth.entrar') }}
        </button>
        <button type="button" role="tab" :class="{ activa: modo === 'registro' }" @click="cambiarModo('registro')">
          {{ t('auth.crearCuenta') }}
        </button>
      </div>

      <p v-if="avisoSesion" class="aviso-sesion">{{ avisoSesion }}</p>

      <form novalidate @submit.prevent="enviar">
        <div class="campo">
          <label for="campo-usuario">{{ t('auth.usuario') }}</label>
          <input
            id="campo-usuario"
            v-model="form.usuario"
            autocomplete="username"
            :placeholder="t('auth.placeholderUsuario')"
            :class="claseCampo('usuario')"
            @blur="tocados.usuario = true"
          />
          <small v-if="mostrarError('usuario')" class="campo-error">{{ t(errores.usuario) }}</small>
        </div>

        <div v-if="modo === 'registro'" class="campo">
          <label for="campo-nombre">{{ t('auth.nombre') }}</label>
          <input
            id="campo-nombre"
            v-model="form.nombre"
            autocomplete="name"
            :placeholder="t('conductores.placeholderNombre')"
            :class="claseCampo('nombre')"
            @blur="tocados.nombre = true"
          />
          <small v-if="mostrarError('nombre')" class="campo-error">{{ t(errores.nombre) }}</small>
        </div>

        <div class="campo">
          <label for="campo-password">{{ t('auth.password') }}</label>
          <input
            id="campo-password"
            v-model="form.password"
            type="password"
            :autocomplete="modo === 'login' ? 'current-password' : 'new-password'"
            :class="claseCampo('password')"
            @blur="tocados.password = true"
          />
          <small v-if="mostrarError('password')" class="campo-error">{{ t(errores.password) }}</small>
        </div>

        <p v-if="error" class="error">{{ error }}</p>

        <button type="submit" class="enviar" :disabled="enviando || hayErrores(errores)">
          <span v-if="enviando" class="girando"></span>
          {{ modo === 'login' ? t('auth.entrar') : t('auth.registrarse') }}
        </button>
      </form>

      <p class="ayuda">{{ modo === 'login' ? t('auth.ayudaLogin') : t('auth.ayudaRegistro') }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Icono from '../components/Icono.vue';
import { iniciarSesion, registrarse } from '../services/auth';
import { mensajeError } from '../services/api';
import { validarCampo, hayErrores } from '../utils/validaciones';
import { IDIOMAS, guardarIdioma } from '../i18n';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const modo = ref('login');
const form = reactive({ usuario: '', nombre: '', password: '' });
const tocados = reactive({ usuario: false, nombre: false, password: false });
const error = ref('');
const enviando = ref(false);

// Si se llego aqui porque el token vencio, se explica el motivo.
const avisoSesion = computed(() => {
  const motivo = route.query.motivo;
  return motivo ? t(`auth.motivo.${motivo}`, t('auth.motivo.TOKEN_INVALIDO')) : '';
});

// Validacion front-end: en el login solo se exige que haya datos;
// en el registro se aplican las mismas reglas que en el backend.
const errores = computed(() => {
  if (modo.value === 'login') {
    return {
      usuario: form.usuario.trim() ? '' : 'validacion.requerido',
      password: form.password ? '' : 'validacion.requerido',
    };
  }
  return {
    usuario: validarCampo('usuario', form.usuario),
    nombre: validarCampo('nombre', form.nombre),
    password: validarCampo('password', form.password),
  };
});

function mostrarError(campo) {
  return errores.value[campo] && (tocados[campo] || form[campo]);
}

function claseCampo(campo) {
  if (mostrarError(campo)) return 'invalido';
  return form[campo] && modo.value === 'registro' ? 'valido' : '';
}

function cambiarModo(nuevo) {
  modo.value = nuevo;
  error.value = '';
  Object.keys(tocados).forEach((k) => { tocados[k] = false; });
}

function cambiarIdioma(lang) {
  locale.value = lang;
  guardarIdioma(lang);
  router.replace({ query: { ...route.query, lang } });
}

// Llamada asincrona al servicio REST /api/auth/login o /api/auth/registro.
async function enviar() {
  Object.keys(tocados).forEach((k) => { tocados[k] = true; });
  if (hayErrores(errores.value)) return;
  error.value = '';
  enviando.value = true;
  try {
    if (modo.value === 'login') {
      await iniciarSesion({ usuario: form.usuario, password: form.password });
    } else {
      await registrarse({ ...form });
    }
    const destino = typeof route.query.destino === 'string' ? route.query.destino : '/';
    router.replace(destino);
  } catch (e) {
    error.value = mensajeError(e, 'comun.errorCarga');
  } finally {
    enviando.value = false;
  }
}
</script>

<style scoped>
.login {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  padding: 2rem 1rem;
  background: linear-gradient(160deg, #0C2238 0%, #155683 60%, #1D6FA5 100%);
}

.login-marca {
  width: 100%;
  max-width: 400px;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  color: #fff;
}
.login-marca > div { display: flex; flex-direction: column; line-height: 1.2; flex: 1; }
.login-marca small { color: #B7CDE0; font-size: 0.78rem; }
.marca-logo {
  width: 46px; height: 46px;
  display: grid; place-items: center;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
}

.login-caja { width: 100%; max-width: 400px; padding: 1.5rem; }

.pestanas { display: flex; gap: 0.3rem; padding: 0.25rem; margin-bottom: 1.2rem; background: var(--bg); border-radius: var(--radius-sm); }
.pestanas button { flex: 1; background: transparent; color: var(--ink-soft); }
.pestanas button:hover { background: rgba(255, 255, 255, 0.6); }
.pestanas button.activa { background: var(--surface); color: var(--ink); box-shadow: var(--shadow); }

.aviso-sesion {
  margin: 0 0 1rem;
  padding: 0.65rem 0.8rem;
  font-size: 0.85rem;
  color: var(--warning);
  background: var(--warning-soft);
  border-radius: var(--radius-sm);
}

.enviar { width: 100%; padding: 0.75rem; }
.girando {
  width: 16px; height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: girar 0.8s linear infinite;
}
@keyframes girar { to { transform: rotate(360deg); } }

.ayuda { margin: 1rem 0 0; font-size: 0.8rem; color: var(--ink-faint); text-align: center; }
</style>
