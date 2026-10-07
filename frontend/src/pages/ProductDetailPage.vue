<template>
  <q-page class="page-wrap" v-if="product"
    ><div class="breadcrumb">
      <router-link to="/products">Products</router-link><q-icon name="chevron_right" />
      {{ product.name }}
    </div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">{{ product.sku }}</div>
        <h1>{{ product.name }}</h1>
        <p>{{ product.description || 'Product inventory detail' }}</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        label="Record transaction"
        no-caps
        :to="{ name: 'transactions', query: { productId: product.id } }"
      />
    </div>
    <div class="detail-grid">
      <q-card flat bordered class="panel stock-hero"
        ><q-card-section
          ><div class="muted">Current stock</div>
          <div class="stock-number">{{ product.stock.toLocaleString('id-ID') }}</div>
          <div class="muted">{{ product.unit }} available</div>
          <q-linear-progress
            :value="product.stock > 0 ? 1 : 0"
            color="primary"
            track-color="blue-1"
            rounded
            class="q-mt-lg" /></q-card-section></q-card
      ><q-card flat bordered class="panel"
        ><q-card-section
          ><h2>Product details</h2>
          <div class="detail-line">
            <span>Spec / Model</span><strong>{{ product.spec || '-' }}</strong>
          </div>
          <div class="detail-line">
            <span>Customer</span
            ><strong>{{ customerStore.getName(product.customerId) || '-' }}</strong>
          </div>
          <div class="detail-line">
            <span>Unit</span><strong>{{ product.unit }}</strong>
          </div></q-card-section
        ></q-card
      ><q-card flat bordered class="panel production-history-card"
        ><q-card-section
          ><div class="row items-center justify-between q-mb-md">
            <div>
              <h2 class="q-mb-xs">Latest Production Order data</h2>
              <div class="muted">Read-only history from the latest complete PO.</div>
            </div>
            <q-spinner v-if="productionStore.loading" color="primary" size="sm" />
          </div>
          <template v-if="latestProductionOrder">
            <div class="detail-line">
              <span>Production Order</span><strong>{{ latestProductionOrder.poNumber }}</strong>
            </div>
            <div class="detail-line">
              <span>Wire Steel</span><strong>{{ latestProductionOrder.wireSteel }}</strong>
            </div>
            <div class="detail-line">
              <span>PCS/KG</span><strong>{{ formatNumber(latestProductionOrder.pcsKg) }}</strong>
            </div>
            <div class="detail-line">
              <span>Price</span><strong>{{ formatNumber(latestProductionOrder.price) }}</strong>
            </div>
          </template>
          <div v-else class="muted">
            Belum ada Production Order dengan data Wire Steel, PCS/KG, dan Price yang lengkap.
          </div></q-card-section
        ></q-card
      >
    </div></q-page
  ><q-page v-else class="page-wrap"><q-banner rounded>Product not found.</q-banner></q-page>
</template>
<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useInventoryStore } from '@/stores/inventory';
import { useCustomerStore } from '@/stores/customers';
import { useProductionStore } from '@/stores/production';
const store = useInventoryStore();
const customerStore = useCustomerStore();
const productionStore = useProductionStore();
const route = useRoute();
onMounted(() => {
  void store.loadProducts();
  void customerStore.load();
  void productionStore.ensureLoaded();
});
const product = computed(() => store.product(Number(route.params.id)));
const latestProductionOrder = computed(
  () =>
    productionStore.orders
      .filter((order) => order.productId === product.value?.id)
      .filter(
        (order) =>
          Boolean(order.wireSteel.trim()) &&
          Number.isFinite(order.pcsKg) &&
          order.pcsKg > 0 &&
          order.price !== null &&
          Number.isFinite(order.price),
      )
      .sort(
        (left, right) =>
          toTimestamp(right.createdAt) - toTimestamp(left.createdAt) || right.id - left.id,
      )[0],
);
function toTimestamp(value: string) {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}
function formatNumber(value: number | null | undefined) {
  return value === null || value === undefined ? '-' : value.toLocaleString('id-ID');
}
</script>
