<template>
  <q-layout view="lHh LpR fFf" class="app-shell">
    <q-header class="bg-white text-dark app-header">
      <q-toolbar class="q-px-lg">
        <q-btn
          flat
          round
          dense
          icon="menu"
          aria-label="Buka sidebar"
          @click="drawerOpen = !drawerOpen"
        />
        <div class="toolbar-title">Inventory workspace</div>
        <q-space />
        <q-btn flat round icon="notifications_none" color="grey-7"
          ><q-badge floating color="negative" rounded label="3"
        /></q-btn>
        <q-btn flat dense label="Sign out" class="q-ml-md" @click="signOut" />
        <q-avatar color="primary" text-color="white" size="38px" class="q-ml-md">AR</q-avatar>
      </q-toolbar>
    </q-header>
    <q-drawer v-model="drawerOpen" show-if-above bordered :width="250" class="bg-white">
      <div class="brand q-pa-lg">
        <div class="brand-mark">A</div>
        <div>
          <div class="brand-name">ARVICO</div>
          <div class="brand-subtitle">STOCK CONTROL</div>
        </div>
      </div>
      <div class="nav-label q-px-lg q-pt-md q-pb-sm">Workspace</div>
      <q-list padding>
        <q-item
          v-for="item in menu"
          :key="item.to"
          clickable
          v-ripple
          :to="item.to"
          :exact="item.to === '/'"
          active-class="nav-active"
          @click="drawerOpen = false"
        >
          <q-item-section avatar><q-icon :name="item.icon" size="20px" /></q-item-section
          ><q-item-section>{{ item.label }}</q-item-section>
        </q-item>
      </q-list>
      <div class="drawer-footer">
        <q-icon name="help_outline" /> <span>Need help?</span
        ><q-btn flat dense label="Guide" color="primary" />
      </div>
    </q-drawer>
    <q-page-container><router-view /></q-page-container>
  </q-layout>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
const drawerOpen = ref(false);
const router = useRouter();
const auth = useAuthStore();
const menu = [
  { label: 'Dashboard', icon: 'space_dashboard', to: '/' },
  { label: 'Barang', icon: 'inventory_2', to: '/products' },
  { label: 'Transaksi', icon: 'swap_vert', to: '/transactions' },
  { label: 'Laporan', icon: 'bar_chart', to: '/reports' },
  { label: 'Spare Part', icon: 'construction', to: '/spare-parts' },
  { label: 'Spare Part Transactions', icon: 'swap_horiz', to: '/spare-parts/transactions' },
  { label: 'Spare Part History', icon: 'history', to: '/spare-parts/movements' },
  { label: 'Spare Part Usage Report', icon: 'summarize', to: '/spare-parts/reports' },
  { label: 'Production / PO', icon: 'factory', to: '/production' },
  { label: 'Pengaturan', icon: 'settings', to: '/settings' },
];
async function signOut() {
  await auth.logout();
  await router.replace({ name: 'login' });
}
</script>
