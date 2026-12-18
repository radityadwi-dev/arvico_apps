import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    meta: { requiresAuth: true },
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/DashboardPage.vue') },
      { path: 'products', component: () => import('@/pages/ProductsPage.vue') },
      { path: 'products/:id', component: () => import('@/pages/ProductDetailPage.vue') },
      {
        path: 'transactions',
        name: 'transactions',
        component: () => import('@/pages/TransactionsPage.vue'),
      },
      {
        path: 'transactions/create',
        name: 'new-transaction',
        component: () => import('@/pages/CreateTransactionPage.vue'),
      },
      {
        path: 'transactions/:id/edit',
        name: 'edit-transaction',
        component: () => import('@/pages/CreateTransactionPage.vue'),
      },
      { path: 'reports', component: () => import('@/pages/ReportsPage.vue') },
      {
        path: 'production',
        name: 'production',
        component: () => import('@/pages/ProductionPage.vue'),
      },
      { path: 'settings', component: () => import('@/pages/SettingsPage.vue') },
    ],
  },
  { path: '/login', name: 'login', component: () => import('@/pages/LoginPage.vue') },
  { path: '/:catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
];

export default routes;
