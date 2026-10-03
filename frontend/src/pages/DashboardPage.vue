<template>
  <q-page class="page-wrap"
    ><div class="page-heading">
      <div>
        <div class="eyebrow">{{ todayLabel }}</div>
        <h1>{{ greeting }}, Admin.</h1>
        <p>Here is what's happening with your inventory today.</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        label="New transaction"
        no-caps
        to="/transactions/create"
      />
    </div>
    <div class="summary-grid">
      <StockSummaryCard
        label="Total products"
        :value="store.products.length"
        icon="inventory_2"
        tone="blue"
        trend="Aktual"
        footnote="data produk"
        trend-class="text-positive"
      /><StockSummaryCard
        label="Total stock units"
        :value="store.totalStock.toLocaleString('id-ID')"
        icon="layers"
        tone="green"
        trend="Aktual"
        footnote="stok tersedia"
        trend-class="text-positive"
      /><StockSummaryCard
        label="Barang habis"
        :value="store.outOfStockProducts.length"
        icon="warning_amber"
        tone="orange"
        trend="Needs attention"
        footnote="stok bernilai 0"
        trend-class="text-negative"
      />
    </div>
    <div class="content-grid q-mt-xl">
      <q-card flat bordered class="panel"
        ><q-card-section class="row items-center"
          ><div>
            <h2>Recent transactions</h2>
            <p class="muted">Latest stock movements across your inventory</p>
          </div>
          <q-space /><q-btn
            flat
            color="primary"
            label="View all"
            no-caps
            to="/transactions" /></q-card-section
        ><q-table
          flat
          :rows="recent"
          :columns="columns"
          row-key="id"
          hide-pagination
          :rows-per-page-options="[0]"
          class="data-table"
          ><template #body-cell-type="props"
            ><q-td :props="props"
              ><q-badge
                :color="props.value === 'IN' ? 'green-1' : 'orange-1'"
                :text-color="props.value === 'IN' ? 'positive' : 'orange-9'"
                :label="props.value === 'IN' ? 'Stock In' : 'Stock Out'"
                rounded /></q-td></template></q-table></q-card
      ><q-card flat bordered class="panel"
        ><q-card-section
          ><h2>Stock alerts</h2>
          <p class="muted">Products that need your attention</p>
          <div v-for="product in store.outOfStockProducts" :key="product.id" class="alert-row">
            <div>
              <strong>{{ product.name }}</strong>
              <div class="muted small">{{ product.unit }}</div>
            </div>
            <q-badge color="red-1" text-color="negative" label="Habis" rounded />
          </div>
          <div v-if="!store.outOfStockProducts.length" class="empty-state">
            All stock levels are healthy.
          </div></q-card-section
        ></q-card
      >
    </div></q-page
  >
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useInventoryStore } from '@/stores/inventory';
import StockSummaryCard from '@/components/StockSummaryCard.vue';
import { isTransactionVisibleToday } from '@/utils/transaction-display';
const store = useInventoryStore();
const currentTime = ref(new Date());
let clockTimer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  void store.load();
  clockTimer = setInterval(() => {
    currentTime.value = new Date();
  }, 60_000);
});
onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer);
});
const greeting = computed(() => {
  const hour = currentTime.value.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
});
const todayLabel = computed(() =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
    .format(currentTime.value)
    .toUpperCase(),
);
const recent = computed(() =>
  store.transactions
    .filter((t) => isTransactionVisibleToday(t.createdAt, currentTime.value))
    .slice(0, 5)
    .map((t) => ({
    ...t,
    product: store.product(t.productId)?.name ?? 'Unknown',
    quantity: `${t.type === 'IN' ? '+' : '-'}${t.quantity}`,
    })),
);
const columns = [
  { name: 'product', label: 'Product', field: 'product', align: 'left' as const },
  { name: 'type', label: 'Type', field: 'type', align: 'left' as const },
  { name: 'quantity', label: 'Quantity', field: 'quantity', align: 'right' as const },
  { name: 'date', label: 'Date', field: 'date', align: 'right' as const },
];
</script>
