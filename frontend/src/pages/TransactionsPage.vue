<template>
  <q-page class="page-wrap"
    ><div class="page-heading">
      <div>
        <div class="eyebrow">INVENTORY FLOW</div>
        <h1>Transaction History</h1>
        <p>
          {{
            productContext
              ? 'Review stock movements for this product.'
              : 'Track every stock movement in one place.'
          }}
        </p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        :label="productContext ? 'New record' : 'Record transaction'"
        no-caps
        :to="recordTransactionTarget"
      />
    </div>
    <q-card v-if="productContext" flat bordered class="panel product-context q-mb-lg"
      ><q-card-section class="row items-center q-col-gutter-lg"
        ><div class="col-12 col-md">
          <div class="muted">Product</div>
          <strong>{{ productContext.sku }}</strong>
          <div v-if="productContext.spec" class="muted">{{ productContext.spec }}</div>
        </div>
        <div class="col-6 col-md">
          <div class="muted">Current stock</div>
          <strong
            >{{ productContext.stock.toLocaleString('id-ID') }} {{ productContext.unit }}</strong
          >
        </div>
        <div class="col-auto">
          <q-btn
            flat
            color="grey-7"
            label="Clear filter"
            no-caps
            to="/transactions"
          /></div></q-card-section></q-card
    ><q-card flat bordered class="panel q-mb-lg"
      ><q-card-section class="row items-center q-col-gutter-md"
        ><div class="col-12 col-md-6">
          <q-input
            v-model="search"
            outlined
            dense
            clearable
            label="Search transaction"
            placeholder="Product / No. DO / note..."
            ><template #prepend><q-icon name="search" /></template
          ></q-input>
        </div>
        <div class="col-12 col-md-4">
          <q-input
            v-model="selectedDate"
            outlined
            dense
            clearable
            type="date"
            label="Tanggal transaction"
          />
        </div>
        <div class="col-12 col-md-auto">
          <q-btn
            flat
            color="grey-7"
            icon="clear"
            label="Clear"
            no-caps
            :disable="!search && !selectedDate"
            @click="clearFilters"
          /></div></q-card-section></q-card
    ><q-card flat bordered class="panel"
      ><q-table
        flat
        :rows="rows"
        :columns="columns"
        row-key="id"
        class="data-table"
        :loading="store.transactionHistoryLoading"
        :pagination="pagination"
        :rows-per-page-options="[5, 10, 20, 50]"
        rows-per-page-label="Records per page"
        @request="handleTableRequest"
        ><template #body-cell-type="props"
          ><q-td :props="props"
            ><q-badge
              :color="props.value === 'IN' ? 'green-1' : 'orange-1'"
              :text-color="props.value === 'IN' ? 'positive' : 'orange-9'"
              :label="props.value === 'IN' ? 'Stock In' : 'Stock Out'"
              rounded /></q-td></template
        ><template #body-cell-quantity="props"
          ><q-td :props="props" :class="props.row.type === 'IN' ? 'text-positive' : 'text-negative'"
            >{{ props.row.type === 'IN' ? '+' : '-' }}{{ props.value }}</q-td
          ></template
        ><template #body-cell-actions="props"
          ><q-td :props="props"
            ><q-btn
              flat
              dense
              color="primary"
              icon="edit"
              aria-label="Edit transaction"
              :to="{
                name: 'edit-transaction',
                params: { id: props.row.id },
                query: productContext ? { productId: productContext.id } : undefined,
              }" />
            <q-btn
              flat
              dense
              color="negative"
              icon="delete"
              aria-label="Delete transaction"
              @click="openDeleteDialog(props.row)" /></q-td></template
        ><template #no-data
          ><div class="empty-state full-width text-center q-pa-xl">
            {{ emptyStateMessage }}
          </div></template
        ><template #loading><q-inner-loading showing color="primary" /></template></q-table></q-card
    ><q-dialog v-model="deleteDialogOpen" persistent
      ><q-card style="width: 440px; max-width: 95vw"
        ><q-card-section
          ><div class="text-h6">Delete transaction?</div>
          <p class="q-mb-none">
            This will reverse its stock movement. The Product and Production Order will not be
            deleted.
          </p></q-card-section
        ><q-card-actions align="right"
          ><q-btn flat label="Cancel" no-caps @click="closeDeleteDialog" />
          <q-btn
            unelevated
            color="negative"
            label="Delete transaction"
            no-caps
            :loading="isDeleting"
            @click="deleteTransaction" /></q-card-actions></q-card></q-dialog
  ></q-page>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useRoute } from 'vue-router';
import { useInventoryStore } from '@/stores/inventory';
import type { Transaction } from '@/types/domain';
import { isTransactionVisibleToday } from '@/utils/transaction-display';
const store = useInventoryStore();
const deleteDialogOpen = ref(false);
const deleteTarget = ref<Transaction | null>(null);
const isDeleting = ref(false);
const route = useRoute();
const search = ref('');
const selectedDate = ref<string | null>(null);
const historyTransactions = ref<Transaction[]>([]);
const currentTime = ref(new Date());
const totalRows = ref(0);
const pagination = ref({ page: 1, rowsPerPage: 10, rowsNumber: 0 });
let filterTimer: ReturnType<typeof setTimeout> | undefined;
let clockTimer: ReturnType<typeof setInterval> | undefined;
let historyRequestId = 0;
const productId = computed(() => {
  const value = route.query.productId;
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
});
const productContext = computed(() =>
  productId.value === null ? undefined : store.product(productId.value),
);
const rows = computed(() =>
  historyTransactions.value.map((t) => {
    const showDetails = isTransactionVisibleToday(t.createdAt, currentTime.value);
    return {
      ...t,
      product: store.product(t.productId)?.name ?? 'Unknown',
      doNumber: showDetails ? t.doNumber : null,
      note: showDetails ? t.note : null,
    };
  }),
);
const emptyStateMessage = computed(() => {
  if (selectedDate.value) return 'Tidak ada transaksi pada tanggal ini.';
  if (search.value.trim()) return 'Tidak ada transaksi yang cocok.';
  return productContext.value ? 'Belum ada transaksi untuk produk ini.' : 'Belum ada transaksi.';
});
const recordTransactionTarget = computed(() =>
  productContext.value
    ? { name: 'new-transaction', query: { productId: productContext.value.id } }
    : { name: 'new-transaction' },
);
const columns = [
  { name: 'id', label: 'ID', field: 'id', align: 'left' as const },
  { name: 'product', label: 'Product', field: 'product', align: 'left' as const },
  { name: 'type', label: 'Type', field: 'type', align: 'left' as const },
  { name: 'quantity', label: 'Quantity', field: 'quantity', align: 'right' as const },
  { name: 'date', label: 'Date', field: 'date', align: 'right' as const },
  { name: 'doNumber', label: 'No. DO', field: 'doNumber', align: 'left' as const },
  { name: 'note', label: 'Note', field: 'note', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
];
onMounted(() => {
  void store.loadProducts();
  void loadHistory();
  clockTimer = setInterval(() => {
    currentTime.value = new Date();
  }, 60_000);
});
onUnmounted(() => {
  if (filterTimer) clearTimeout(filterTimer);
  if (clockTimer) clearInterval(clockTimer);
});
watch(productId, () => {
  pagination.value = { ...pagination.value, page: 1 };
  void loadHistory();
});
watch([selectedDate, search], () => {
  pagination.value = { ...pagination.value, page: 1 };
  if (filterTimer) clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    void loadHistory();
  }, 400);
});
async function loadHistory() {
  const requestId = ++historyRequestId;
  const page = pagination.value.page;
  const limit = pagination.value.rowsPerPage;
  historyTransactions.value = [];
  try {
    const response = await store.loadTransactionHistory({
      productId: productId.value ?? undefined,
      date: selectedDate.value ?? undefined,
      search: search.value,
      page,
      limit,
    });
    if (requestId !== historyRequestId) return;
    historyTransactions.value = response.data;
    totalRows.value = response.meta?.total ?? response.data.length;
    pagination.value = {
      ...pagination.value,
      page,
      rowsPerPage: limit,
      rowsNumber: totalRows.value,
    };
  } catch (error) {
    if (requestId !== historyRequestId) return;
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Transaction gagal diambil.',
      icon: 'error',
    });
  }
}
function handleTableRequest(request: { pagination: { page: number; rowsPerPage: number } }) {
  pagination.value = {
    ...pagination.value,
    page: request.pagination.page,
    rowsPerPage: request.pagination.rowsPerPage,
  };
  void loadHistory();
}
function clearFilters() {
  selectedDate.value = null;
  search.value = '';
}
const openDeleteDialog = (transaction: Transaction) => {
  deleteTarget.value = transaction;
  deleteDialogOpen.value = true;
};
const closeDeleteDialog = () => {
  if (isDeleting.value) return;
  deleteDialogOpen.value = false;
  deleteTarget.value = null;
};
const deleteTransaction = async () => {
  if (!deleteTarget.value || isDeleting.value) return;
  isDeleting.value = true;
  try {
    await store.deleteTransaction(deleteTarget.value.id);
    await loadHistory();
    Notify.create({
      type: 'positive',
      message: 'Transaction deleted successfully',
      icon: 'check_circle',
    });
    deleteDialogOpen.value = false;
    deleteTarget.value = null;
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Transaction gagal dihapus.',
      icon: 'error',
    });
  } finally {
    isDeleting.value = false;
  }
};
</script>
