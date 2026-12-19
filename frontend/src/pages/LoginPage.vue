<template>
  <div class="login-page">
    <q-card flat bordered class="login-card">
      <q-card-section class="login-header">
        <div class="login-title">Arvico Apps</div>
        <div class="login-subtitle">Owner sign in</div>
      </q-card-section>
      <q-card-section class="login-form-section">
        <q-form class="login-form" @submit.prevent="submit">
          <q-input
            class="login-field"
            v-model.trim="email"
            type="email"
            label="Email"
            autocomplete="username"
            outlined
            :disable="saving"
          />
          <q-input
            class="login-field"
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
          <div class="login-submit-wrap">
            <q-btn
              class="login-submit full-width"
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

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  background: #fafafa;
}

.login-card {
  width: min(420px, 80vw);
  border: 1px solid #e1e6eb;
  border-radius: 9px;
  background: #fff;
  box-shadow: 0 2px 8px rgb(23 33 43 / 10%);
}

.login-header {
  padding: 22px 22px 11px;
}

.login-title {
  color: #142238;
  font: 700 32px/1.15 'Space Grotesk', sans-serif;
  letter-spacing: -0.7px;
}

.login-subtitle {
  margin-top: 5px;
  color: #465267;
  font-size: 18px;
  line-height: 1.35;
}

.login-form-section {
  padding: 0 22px 20px;
}

.login-form {
  display: grid;
  gap: 14px;
  width: 100%;
}

.login-field {
  width: 100%;
}

.login-field :deep(.q-field__control) {
  min-height: 47px;
  height: 47px;
  border-radius: 6px;
}

.login-field :deep(.q-field__native),
.login-field :deep(.q-field__label) {
  color: #465267;
  font-size: 16px;
}

.login-field :deep(.q-field__append) {
  height: 47px;
}

.login-submit-wrap,
.login-submit {
  width: 100%;
}

.login-submit {
  min-height: 38px;
  border-radius: 5px;
  font-size: 16px;
  font-weight: 500;
}

@media (max-width: 480px) {
  .login-card {
    width: 100%;
  }
}
</style>
