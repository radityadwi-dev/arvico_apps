import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { ApiError, api } from '@/services/api';

export const useAuthStore = defineStore('auth', () => {
  const authenticated = ref(false);
  const loading = ref(false);
  const checked = ref(false);

  async function ensureAuthenticated() {
    if (checked.value) return authenticated.value;
    loading.value = true;
    try {
      await api.auth.me();
      authenticated.value = true;
    } catch (error) {
      authenticated.value = false;
      api.auth.clearToken();
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    } finally {
      checked.value = true;
      loading.value = false;
    }
    return authenticated.value;
  }

  async function login(email: string, password: string) {
    await api.auth.login(email, password);
    authenticated.value = true;
    checked.value = true;
  }

  async function logout() {
    try {
      await api.auth.logout();
    } finally {
      authenticated.value = false;
      checked.value = true;
    }
  }

  function invalidate() {
    authenticated.value = false;
    checked.value = true;
  }

  return {
    authenticated: computed(() => authenticated.value),
    loading,
    login,
    logout,
    ensureAuthenticated,
    invalidate,
  };
});
