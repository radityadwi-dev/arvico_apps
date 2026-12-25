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
      {
        path: 'spare-parts',
        name: 'spare-parts',
        component: () => import('@/pages/SparePartsPage.vue'),
      },
      {
        path: 'spare-parts/transactions',
        name: 'spare-part-transactions',
        component: () => import('@/pages/SparePartTransactionsPage.vue'),
      },
      {
        path: 'spare-parts/movements',
        name: 'spare-part-movements',
        component: () => import('@/pages/SparePartMovementHistoryPage.vue'),
      },
      {
        path: 'spare-parts/reports',
        name: 'spare-part-reports',
        component: () => import('@/pages/SparePartUsageReportPage.vue'),
      },
      {
        path: 'spare-parts/:id',
        name: 'spare-part-detail',
        component: () => import('@/pages/SparePartDetailPage.vue'),
      },
    ],
  },
  { path: '/login', name: 'login', component: () => import('@/pages/LoginPage.vue') },
  { path: '/:catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
];

export default routes;
