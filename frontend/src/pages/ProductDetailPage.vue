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
      >
    </div></q-page
  ><q-page v-else class="page-wrap"><q-banner rounded>Product not found.</q-banner></q-page>
</template>
<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useInventoryStore } from '@/stores/inventory';
import { useCustomerStore } from '@/stores/customers';
const store = useInventoryStore();
const customerStore = useCustomerStore();
onMounted(() => {
  void store.loadProducts();
  void customerStore.load();
});
const product = computed(() => store.product(Number(useRoute().params.id)));
</script>
