import { defineRouter } from '#q-app';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';

import routes from './routes';
import { useAuthStore } from '@/stores/auth';
import { api } from '@/services/api';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter((/* { store, ssrContext } */) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  api.onUnauthorized(() => {
    api.auth.clearToken();
    const auth = useAuthStore();
    auth.invalidate();
    if (Router.currentRoute.value.name !== 'login') void Router.replace({ name: 'login' });
  });

  Router.beforeEach(async (to) => {
    const auth = useAuthStore();
    if (to.name === 'login') {
      if (await auth.ensureAuthenticated()) return '/';
      return true;
    }
    if (!to.meta.requiresAuth) return true;
    if (await auth.ensureAuthenticated()) return true;
    return { name: 'login', query: { redirect: to.fullPath } };
  });

  return Router;
});
