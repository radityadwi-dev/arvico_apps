<template>
  <q-page class="page-wrap narrow-page">
    <div class="breadcrumb">
      <router-link :to="historyTarget">Transactions</router-link><q-icon name="chevron_right" />
      {{ isEditing ? 'Edit transaction' : 'New transaction' }}
    </div>
    <div class="page-heading">
      <div>
        <div class="eyebrow">INVENTORY FLOW</div>
        <h1>{{ isEditing ? 'Edit transaction' : 'New transaction' }}</h1>
        <p>Record incoming or outgoing stock movement.</p>
      </div>
    </div>
    <q-banner v-if="missingTransaction" rounded class="bg-negative text-white q-mb-lg"
      >Transaction not found.</q-banner
    >
    <q-card v-else flat bordered class="panel form-card"
      ><q-form @submit.prevent="submit"
        ><q-card-section class="q-gutter-lg">
          <q-btn-toggle
            v-model="form.type"
            spread
            no-caps
            unelevated
            toggle-color="primary"
            :options="[
              { label: 'Stock In', value: 'IN' },
              { label: 'Stock Out', value: 'OUT' },
            ]"
            :disable="isSaving"
          />
          <q-select
            v-model="form.productId"
            outlined
            label="Product *"
            :options="productOptions"
            emit-value
            map-options
            :disable="Boolean(productContext) || isEditing || isSaving"
            :hint="productContext ? 'Product dikunci dari transaction history.' : ''"
            :rules="[(v) => !!v || 'Product is required']"
          />
          <q-select
            v-if="form.productId"
            v-model="form.productionOrderId"
            outlined
            clearable
            emit-value
            map-options
            :label="form.type === 'OUT' ? 'PO terkait *' : 'PO terkait'"
            :hint="
              form.type === 'OUT' ? 'Stock Out harus dikaitkan ke PO.' : 'Opsional untuk Stock In.'
            "
            :options="productionOrderOptions"
            :disable="isSaving"
            :rules="[
              (value) => form.type !== 'OUT' || Boolean(value) || 'PO terkait wajib dipilih',
            ]"
          />
          <div class="row q-col-gutter-md">
            <div class="col-12 col-md-6">
              <q-input
                v-model.number="form.quantity"
                outlined
                type="number"
                label="Quantity *"
                :disable="isSaving"
                :hint="
                  selectedProduct
                    ? `Available: ${selectedProduct.stock} ${selectedProduct.unit}`
                    : ''
                "
                :rules="[
                  (v) => v > 0 || 'Quantity must be greater than zero',
                  (v) =>
                    form.type === 'IN' || v <= availableForOut || 'Quantity exceeds current stock',
                ]"
              />
            </div>
            <div class="col-12 col-md-6">
              <q-input
                v-model="form.date"
                outlined
                type="date"
                label="Date *"
                :disable="isSaving"
                :rules="[(v) => !!v || 'Date is required']"
              />
            </div>
          </div>
          <q-input
            v-if="form.type === 'OUT'"
            v-model="form.doNumber"
            outlined
            label="No. DO"
            hint="Nomor Delivery Order untuk Stock Out"
            :disable="isSaving"
          />
          <q-input
            v-model="form.note"
            outlined
            type="textarea"
            label="Note"
            autogrow
            :disable="isSaving"
          /> </q-card-section
        ><q-card-actions align="right" class="q-pa-lg"
          ><q-btn flat label="Cancel" :to="historyTarget" no-caps :disable="isSaving" /><q-btn
            unelevated
            color="primary"
            :label="isEditing ? 'Update transaction' : 'Save transaction'"
            type="submit"
            no-caps
            :loading="isSaving"
            :disable="isSaving" /></q-card-actions></q-form
    ></q-card>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Notify } from 'quasar';
import { useInventoryStore } from '@/stores/inventory';
import { useProductionStore } from '@/stores/production';
import type { TransactionType } from '@/types/domain';

const store = useInventoryStore();
const productionStore = useProductionStore();
onMounted(() => {
  void Promise.all([store.loadProducts(), store.loadTransactions(), productionStore.load()]);
});
const route = useRoute();
const router = useRouter();
const isSaving = ref(false);
const form = reactive<{
  type: TransactionType;
  productId: number | null;
  quantity: number;
  date: string;
  doNumber: string;
  productionOrderId: number | null;
  note: string;
}>({
  type: 'IN',
  productId: null,
  quantity: 1,
  date: new Date().toISOString().slice(0, 10),
  doNumber: '',
  productionOrderId: null,
  note: '',
});
const transactionId = computed(() => {
  const id = Number(route.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
});
const isEditing = computed(() => transactionId.value !== null);
const existingTransaction = computed(() =>
  transactionId.value === null
    ? undefined
    : store.transactions.find((transaction) => transaction.id === transactionId.value),
);
const missingTransaction = computed(() => isEditing.value && !existingTransaction.value);
const queryProductId = computed(() => {
  const value = route.query.productId;
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
});
const productContext = computed(() =>
  queryProductId.value === null ? undefined : store.product(queryProductId.value),
);
const productOptions = computed(() =>
  store.productRows.map((product) => ({
    label: `${product.name} (${product.sku})`,
    value: product.id,
  })),
);
const productionOrderOptions = computed(() =>
  productionStore.orders
    .filter((order) => order.productId === form.productId)
    .map((order) => ({ label: `${order.poNumber} — ${order.customer}`, value: order.id })),
);
const selectedProduct = computed(() => store.product(form.productId ?? 0));
const availableForOut = computed(() => {
  const stock = selectedProduct.value?.stock ?? 0;
  if (!isEditing.value || !existingTransaction.value) return stock;
  return (
    stock -
    (existingTransaction.value.type === 'IN'
      ? existingTransaction.value.quantity
      : -existingTransaction.value.quantity)
  );
});
const historyTarget = computed(() =>
  productContext.value
    ? { name: 'transactions', query: { productId: productContext.value.id } }
    : { name: 'transactions' },
);

watch(
  existingTransaction,
  (transaction) => {
    if (!transaction) return;
    Object.assign(form, transaction, {
      doNumber: transaction.doNumber ?? '',
      productionOrderId: transaction.productionOrderId ?? null,
    });
  },
  { immediate: true },
);
watch(
  queryProductId,
  () => {
    if (!isEditing.value) form.productId = productContext.value?.id ?? null;
  },
  { immediate: true },
);
watch(
  () => form.productId,
  () => {
    if (!productionOrderOptions.value.some((option) => option.value === form.productionOrderId)) {
      form.productionOrderId = null;
    }
  },
);

async function submit() {
  if (isSaving.value || !form.productId || missingTransaction.value) return;
  isSaving.value = true;
  try {
    const input = {
      ...form,
      productId: form.productId,
      productionOrderId: form.productionOrderId ?? undefined,
    };
    if (isEditing.value && transactionId.value !== null) {
      await store.updateTransaction(transactionId.value, input);
      Notify.create({
        type: 'positive',
        message: 'Transaction updated successfully',
        icon: 'check_circle',
      });
    } else {
      await store.addTransaction(input);
      Notify.create({
        type: 'positive',
        message: 'Transaction saved successfully',
        icon: 'check_circle',
      });
    }
    await router.push(historyTarget.value);
  } catch {
    Notify.create({
      type: 'negative',
      message: isEditing.value
        ? 'Failed to update transaction. Please try again.'
        : 'Failed to save transaction. Please try again.',
      icon: 'error',
    });
  } finally {
    isSaving.value = false;
  }
}
</script>
