import { createRouter, createWebHistory } from 'vue-router';
import InicioView from './views/InicioView.vue';
import PlacasView from './views/PlacasView.vue';
import ConductoresView from './views/ConductoresView.vue';
import ClimaView from './views/ClimaView.vue';
import { autenticado } from './services/sesion';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('./views/LoginView.vue'),
    meta: { publica: true, tituloKey: 'auth.entrar' },
  },
  { path: '/', name: 'inicio', component: InicioView, meta: { tituloKey: 'nav.inicio' } },
  { path: '/placas', name: 'placas', component: PlacasView, meta: { tituloKey: 'nav.placas' } },
  {
    path: '/importar',
    name: 'importar',
    component: () => import('./views/ImportarView.vue'),
    meta: { tituloKey: 'nav.importar' },
  },
  { path: '/conductores', name: 'conductores', component: ConductoresView, meta: { tituloKey: 'nav.conductores' } },
  { path: '/clima', name: 'clima', component: ClimaView, meta: { tituloKey: 'nav.clima' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Guardia de navegacion: sin un JWT vigente solo se puede ver el login.
router.beforeEach((to) => {
  if (to.meta.publica) {
    return to.name === 'login' && autenticado() ? { name: 'inicio' } : true;
  }
  if (!autenticado()) {
    return { name: 'login', query: { destino: to.fullPath } };
  }
  return true;
});

export default router;
