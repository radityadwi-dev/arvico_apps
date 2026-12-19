<template>
  <div class="flex flex-center bg-grey-2" style="min-height: 100vh">
    <q-card flat bordered style="width: min(420px, 92vw)">
      <q-card-section>
        <div class="text-h5 text-weight-bold">Arvico Apps</div>
        <div class="text-subtitle2 text-grey-7 q-mt-xs">Owner sign in</div>
      </q-card-section>
      <q-card-section>
        <q-form class="q-gutter-md" style="width: 100%" @submit.prevent="submit">
          <q-input
            v-model.trim="email"
            type="email"
            label="Email"
            autocomplete="username"
            outlined
            :disable="saving"
          />
          <q-input
            v-model="password"
            :type="passwordVisible ? 'text' : 'password'"
            label="Password"
            autocomplete="current-password"
            outlined
            :disable="saving"
          >
            <template #append>
              <q-icon
                :name="passwordVisible ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                :aria-label="passwordVisible ? 'Hide password' : 'Show password'"
                @click.stop="passwordVisible = !passwordVisible"
              />
            </template>
          </q-input>
          <q-banner v-if="error" rounded class="bg-negative text-white">{{ error }}</q-banner>
          <div class="full-width">
            <q-btn
              class="full-width"
              type="submit"
              color="primary"
              label="Sign in"
              :loading="saving"
              :disable="!email || !password"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const email = ref('');
const password = ref('');
const passwordVisible = ref(false);
const saving = ref(false);
const error = ref('');

async function submit() {
  saving.value = true;
  error.value = '';
  try {
    await auth.login(email.value, password.value);
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/';
    await router.replace(redirect);
  } catch (cause) {
    error.value =
      cause instanceof ApiError && cause.status === 401
        ? 'Invalid email or password.'
        : 'Unable to sign in.';
  } finally {
    saving.value = false;
  }
}
</script>
