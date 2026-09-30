<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">MANUFACTURING</div>
        <h1>Production / PO</h1>
        <p>PO, stok gudang saat ini, dan riwayat transaksi.</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        label="Tambah PO"
        no-caps
        :loading="formLoading"
        :disable="formLoading"
        @click="openAddDialog"
      />
    </div>
    <q-banner rounded class="q-mb-md bg-blue-1 text-primary"
      >Finish Good menunjukkan stok gudang saat ini. Stock In, Stock Out, dan No. DO dibaca dari
      Transaction.</q-banner
    >
    <q-card flat bordered>
      <q-table
        :rows="rows"
        :columns="columns"
        row-key="id"
        flat
        :rows-per-page-options="[10, 20, 50]"
        rows-per-page-label="Baris per halaman"
        no-data-label="Tidak ada PO atau aktivitas yang sesuai."
      >
        <template #top
          ><div class="table-toolbar full-width">
            <q-input
              v-model="search"
              outlined
              dense
              clearable
              placeholder="Cari PO / Part / Model..."
              style="min-width: 230px"
              ><template #prepend><q-icon name="search" /></template
            ></q-input></div
        ></template>
        <template #header-cell-customer="props"
          ><q-th :props="props"
            ><q-select
              v-model="selectedCustomer"
              borderless
              dense
              clearable
              emit-value
              map-options
              label="Customer: Semua"
              style="min-width: 170px"
              :options="customerOptions"
              @click.stop /></q-th
        ></template>
        <template #body-cell-finishGood="props"
          ><q-td :props="props">{{ formatNumber(props.value) }}</q-td></template
        >
        <template #body-cell-doNumbers="props"
          ><q-td :props="props"
            ><div v-if="props.value.length" class="do-list">
              <div v-for="number in props.value" :key="number">{{ number }}</div>
            </div>
            <span v-else>—</span></q-td
          ></template
        >
        <template #body-cell-actions="props"
          ><q-td :props="props" class="text-right"
            ><q-btn
              flat
              round
              dense
              icon="edit"
              color="grey-7"
              @click="openEditDialog(props.row.order)" /><q-btn
              flat
              round
              dense
              icon="delete"
              color="negative"
              @click="confirmDelete(props.row.order)" /></q-td
        ></template>
      </q-table>
    </q-card>
    <q-dialog v-model="dialogOpen" persistent
      ><q-card style="width: 620px; max-width: 95vw"
        ><q-card-section
          ><div class="text-h6">{{ editingId === null ? 'Tambah PO' : 'Edit PO' }}</div>
          <div class="muted">PO tidak membuat stok atau transaksi baru.</div></q-card-section
        ><q-form @submit.prevent="saveOrder"
          ><q-card-section class="q-gutter-y-md"
            ><q-select
              v-model="form.productId"
              outlined
              emit-value
              map-options
              label="Part / Model *"
              :options="productOptions"
              :rules="[(value) => Boolean(value) || 'Part / Model wajib diisi']" />
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-input v-model="form.poNumber" outlined label="PO *" :rules="[required]" />
              </div>
              <div class="col-12 col-md-6">
                <q-select
                  v-model="form.customerId"
                  outlined
                  emit-value
                  map-options
                  label="Customer *"
                  :options="formCustomerOptions"
                  option-label="label"
                  option-value="value"
                  use-input
                  fill-input
                  hide-selected
                  input-debounce="0"
                  :loading="customerStore.loading || creatingCustomer"
                  :disable="!form.productId || isSaving || creatingCustomer"
                  :hint="form.productId ? '' : 'Pilih Part / Model terlebih dahulu'"
                  :rules="[(value) => Boolean(value) || 'Customer wajib diisi']"
                  @filter="customerSearch = $event"
                  @update:model-value="handleCustomerSelection"
                />
              </div>
            </div>
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-input
                  v-model="form.wireSteel"
                  outlined
                  label="Wire Steel *"
                  :rules="[required]"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model.number="form.pcsKg"
                  outlined
                  type="number"
                  label="PCS/KG *"
                  :rules="[(value) => value > 0 || 'PCS/KG harus lebih dari 0']"
                />
              </div>
            </div>
            <q-input
              v-model.number="form.targetQuantity"
              outlined
              type="number"
              min="0"
              label="Target PO"
              hint="Opsional; bukan Finish Good." /></q-card-section
          ><q-card-actions align="right" class="q-pa-md"
            ><q-btn flat label="Batal" no-caps @click="dialogOpen = false" /><q-btn
              unelevated
              color="primary"
              label="Simpan"
              type="submit"
              no-caps
              :loading="isSaving"
              :disable="isSaving" /></q-card-actions></q-form></q-card
    ></q-dialog>
    <q-dialog v-model="deleteDialogOpen"
      ><q-card style="min-width: 320px"
        ><q-card-section
          ><div class="text-h6">Hapus PO?</div>
          <div class="q-mt-sm text-grey-7">
            Data PO akan dihapus. Transaction dan stok tidak berubah.
          </div></q-card-section
        ><q-card-actions align="right"
          ><q-btn flat label="Batal" no-caps @click="deleteDialogOpen = false" /><q-btn
            unelevated
            color="negative"
            label="Hapus"
            no-caps
            @click="deleteOrder" /></q-card-actions></q-card
    ></q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useInventoryStore } from '@/stores/inventory';
import { useCustomerStore } from '@/stores/customers';
import {
  type ProductionInput,
  type ProductionOrder,
  useProductionStore,
} from '@/stores/production';
type ProductionTableRow = {
  id: number;
  order: ProductionOrder;
  customer: string;
  poNumber: string;
  partModel: string;
  wireSteel: string;
  finishGood: number;
  pcsKg: number;
  doNumbers: string[];
  [key: string]: unknown;
};
const inventoryStore = useInventoryStore();
const customerStore = useCustomerStore();
const productionStore = useProductionStore();
const selectedCustomer = ref<string | null>(null);
const search = ref('');
const dialogOpen = ref(false);
const deleteDialogOpen = ref(false);
const editingId = ref<number | null>(null);
const deleteTarget = ref<ProductionOrder | null>(null);
const isSaving = ref(false);
const formLoading = ref(false);
const customerSearch = ref('');
const creatingCustomer = ref(false);
const createCustomerValue = '__create_customer__';
const customerOptions = computed(() =>
  [...new Set(productionStore.orders.map((order) => order.customer))].map((name) => ({
    label: name,
    value: name,
  })),
);
const productOptions = computed(() =>
  inventoryStore.products.map((product) => ({
    label: product.sku || product.name,
    value: product.id,
  })),
);
const selectedProduct = computed(() => inventoryStore.product(form.productId));
const formCustomerOptions = computed(() => {
  const query = customerSearch.value.trim().toLowerCase();
  const available = customerStore.customers.filter((customer) =>
    customer.name.toLowerCase().includes(query),
  );
  const options: Array<{ label: string; value: number | string }> = available.map((customer) => ({
    label: customer.name,
    value: customer.id,
  }));
  if (query && !customerStore.customers.some((customer) => customer.name.toLowerCase() === query))
    options.push({
      label: `+ Tambah "${customerSearch.value.trim()}"`,
      value: createCustomerValue,
    });
  return options;
});
const filteredOrders = computed(() => {
  const query = search.value.trim().toLowerCase();
  return productionStore.orders.flatMap((order) => {
    if (selectedCustomer.value && order.customer !== selectedCustomer.value) return [];
    const product = order.product;
    const partModel = product.sku || product.name;
    if (query && !`${order.poNumber} ${partModel}`.toLowerCase().includes(query)) return [];
    return [{ order, product, partModel }];
  });
});
const activityDates = computed(() =>
  [
    ...new Set(
      filteredOrders.value.flatMap(({ order }) =>
        order.transactions.map((transaction) => transaction.date),
      ),
    ),
  ].sort(),
);
function formatHeaderDate(date: string) {
  const [year, month, day] = date.split('-');
  return year && month && day ? `${day}-${month}-${year}` : date;
}
const columns = computed(() => [
  { name: 'customer', label: 'Customer', field: 'customer', align: 'left' as const },
  { name: 'poNumber', label: 'PO', field: 'poNumber', align: 'left' as const },
  { name: 'partModel', label: 'Part / Model', field: 'partModel', align: 'left' as const },
  { name: 'wireSteel', label: 'Wire Steel', field: 'wireSteel', align: 'left' as const },
  { name: 'finishGood', label: 'Finish Good', field: 'finishGood', align: 'right' as const },
  { name: 'pcsKg', label: 'PCS/KG', field: 'pcsKg', align: 'right' as const },
  ...activityDates.value.flatMap((date) => [
    {
      name: `stockIn-${date}`,
      label: `Stock In ${formatHeaderDate(date)}`,
      field: `stockIn-${date}`,
      align: 'right' as const,
      format: formatNumber,
    },
    {
      name: `stockOut-${date}`,
      label: `Stock Out ${formatHeaderDate(date)}`,
      field: `stockOut-${date}`,
      align: 'right' as const,
      format: formatNumber,
    },
  ]),
  { name: 'doNumbers', label: 'No. DO', field: 'doNumbers', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
]);
const rows = computed<ProductionTableRow[]>(() => {
  return filteredOrders.value.map(({ order, product, partModel }) => {
    const movements = order.transactions;
    const row: ProductionTableRow = {
      id: order.id,
      order,
      customer: order.customer,
      poNumber: order.poNumber,
      partModel,
      wireSteel: order.wireSteel,
      finishGood: product.currentStock,
      pcsKg: order.pcsKg,
      doNumbers: [
        ...new Set(
          movements
            .filter((transaction) => transaction.type === 'OUT')
            .map((transaction) => transaction.doNumber?.trim())
            .filter((number): number is string => Boolean(number)),
        ),
      ],
    };
    activityDates.value.forEach((date) => {
      const dayMovements = movements.filter((transaction) => transaction.date === date);
      const stockIn = dayMovements
        .filter((transaction) => transaction.type === 'IN')
        .reduce((total, transaction) => total + transaction.quantity, 0);
      const stockOut = dayMovements
        .filter((transaction) => transaction.type === 'OUT')
        .reduce((total, transaction) => total + transaction.quantity, 0);
      row[`stockIn-${date}`] = stockIn || null;
      row[`stockOut-${date}`] = stockOut || null;
    });
    return row;
  });
});
const form = reactive<ProductionInput>({
  productId: 0,
  poNumber: '',
  customerId: null,
  wireSteel: '',
  pcsKg: 0,
  targetQuantity: undefined,
});
const required = (value: string) => Boolean(value?.trim()) || 'Wajib diisi';
function resetForm() {
  Object.assign(form, {
    productId: 0,
    poNumber: '',
    customerId: null,
    wireSteel: '',
    pcsKg: 0,
    targetQuantity: undefined,
  });
}
async function openAddDialog() {
  editingId.value = null;
  resetForm();
  formLoading.value = true;
  try {
    await Promise.all([inventoryStore.loadProducts(), customerStore.load()]);
    customerSearch.value = '';
    dialogOpen.value = true;
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Data form PO gagal dimuat.',
      icon: 'error',
    });
  } finally {
    formLoading.value = false;
  }
}
const handleCustomerSelection = async (value: number | string | null) => {
  if (value !== createCustomerValue) return;
  const name = customerSearch.value.trim();
  creatingCustomer.value = true;
  try {
    const customer = await customerStore.createOrGet(name);
    form.customerId = customer.id;
    customerSearch.value = customer.name;
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Customer gagal dibuat.',
      icon: 'error',
    });
  } finally {
    creatingCustomer.value = false;
  }
};
watch(
  () => form.productId,
  (productId) => {
    const options = formCustomerOptions.value;
    if (!productId || !options.some((option) => option.value === form.customerId)) {
      const value =
        selectedProduct.value?.customerId ?? (options.length === 1 ? options[0]?.value : null);
      form.customerId = typeof value === 'number' ? value : null;
    }
  },
);
function openEditDialog(order: ProductionOrder) {
  editingId.value = order.id;
  Object.assign(form, order);
  customerSearch.value = order.customer;
  dialogOpen.value = true;
}
async function saveOrder() {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    const parsedCustomerId =
      typeof form.customerId === 'number' ? form.customerId : Number(form.customerId);
    const customerId = Number.isInteger(parsedCustomerId) && parsedCustomerId > 0 ? parsedCustomerId : null;
    if (editingId.value === null) await productionStore.addOrder({ ...form, customerId });
    else await productionStore.updateOrder(editingId.value, { ...form, customerId });
    dialogOpen.value = false;
    Notify.create({ type: 'positive', message: 'PO berhasil disimpan.', icon: 'check_circle' });
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'PO gagal disimpan.',
      icon: 'error',
    });
  } finally {
    isSaving.value = false;
  }
}
function confirmDelete(order: ProductionOrder) {
  deleteTarget.value = order;
  deleteDialogOpen.value = true;
}
function deleteOrder() {
  if (!deleteTarget.value) return;
  try {
    productionStore.deleteOrder(deleteTarget.value.id);
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'PO gagal dihapus.',
      icon: 'error',
    });
  }
}
function formatNumber(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : value.toLocaleString('id-ID');
}
onMounted(() => {
  void productionStore.load();
});
</script>

<style scoped>
.table-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.do-list {
  line-height: 1.6;
}
</style>
