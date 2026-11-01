<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">MANUFACTURING</div>
        <h1>Production / PO</h1>
        <p>PO, pengiriman, dan stok Finish Good.</p>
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
      >Finish Good menunjukkan stok global Product. Ringkasan pengiriman dan No. DO berasal dari
      transaksi yang terkait dengan PO.</q-banner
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
              placeholder="Cari PO / Customer / Part / Wire Steel / No. DO..."
              class="production-search"
              ><template #prepend><q-icon name="search" /></template
            ></q-input>
            <q-select
              v-model="selectedStatus"
              outlined
              dense
              clearable
              label="Status: Semua"
              class="production-filter"
              :options="statusOptions"
            />
            <q-select
              v-model="selectedCustomer"
              outlined
              dense
              clearable
              emit-value
              map-options
              label="Customer: Semua"
              class="production-customer-filter"
              :options="customerOptions"
            /></div
        ></template>
        <template #body-cell-finishGood="props"
          ><q-td :props="props">{{ formatNumber(props.value) }}</q-td></template
        >
        <template #body-cell-price="props"
          ><q-td :props="props">{{ formatNumber(props.value) }}</q-td></template
        >
        <template #body-cell-scheduleDelivery="props"
          ><q-td :props="props">{{ formatDate(props.value) }}</q-td></template
        >
        <template #body-cell-totalDelivered="props"
          ><q-td :props="props">{{ formatNumber(props.value) }}</q-td></template
        >
        <template #body-cell-remainingQuantity="props"
          ><q-td :props="props">
            <div :class="remainingClass(props.row.order.deliveryStatus)">
              {{ formatNumber(props.value) }}
            </div>
            <q-badge
              :color="statusColor(props.row.order.deliveryStatus)"
              :label="props.row.order.deliveryStatus"
            /> </q-td
        ></template>
        <template #body-cell-amount="props"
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
              aria-label="Edit PO"
              @click="openEditDialog(props.row.order)" /><q-btn
              flat
              round
              dense
              icon="delete"
              color="negative"
              aria-label="Delete PO"
              @click="openDeleteDialog(props.row.order)" /></q-td
        ></template>
      </q-table>
    </q-card>
    <q-dialog v-model="deleteDialogOpen" persistent
      ><q-card style="width: 440px; max-width: 95vw"
        ><q-card-section
          ><div class="text-h6">Hapus Production Order?</div>
          <p v-if="deleteTarget" class="q-mb-none">
            Hapus PO <strong>{{ deleteTarget.poNumber }}</strong> untuk Part / Model
            <strong>{{ deleteTarget.product.sku || deleteTarget.product.name }}</strong
            >?
          </p></q-card-section
        ><q-card-actions align="right"
          ><q-btn flat label="No" no-caps @click="closeDeleteDialog" /><q-btn
            unelevated
            color="negative"
            label="Hapus"
            no-caps
            :loading="isDeleting"
            @click="deleteOrder" /></q-card-actions></q-card
    ></q-dialog>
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
              use-input
              input-debounce="0"
              label="Part / Model *"
              placeholder="Cari SKU atau nama product..."
              :options="visibleProductOptions"
              option-label="label"
              option-value="value"
              @filter="filterProducts"
              :rules="[(value) => Boolean(value) || 'Part / Model wajib diisi']" />
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-select
                  v-model="form.poNumber"
                  outlined
                  use-input
                  input-debounce="0"
                  new-value-mode="add-unique"
                  label="No. PO *"
                  hint="Pilih PO lama atau ketik PO baru"
                  :options="filteredPoOptions"
                  :rules="[required]"
                  @filter="filterPoNumbers"
                  @new-value="handleNewPoNumber"
                  @update:model-value="handlePoNumberSelection"
                  @blur="commitPoNumberInput"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-select
                  v-model="form.customerId"
                  outlined
                  emit-value
                  map-options
                  label="Customer *"
                  :options="customerSelectOptions"
                  option-label="label"
                  option-value="value"
                  use-input
                  :loading="customerStore.loading"
                  :disable="!form.productId || isSaving"
                  :hint="form.productId ? '' : 'Pilih Part / Model terlebih dahulu'"
                  :rules="[(value) => Boolean(value) || 'Customer wajib diisi']"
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
            <q-banner
              v-if="isLoadingTemplate || templateMessage"
              dense
              rounded
              class="bg-green-1 text-positive"
            >
              <q-spinner v-if="isLoadingTemplate" size="16px" class="q-mr-sm" />
              {{ templateMessage || 'Mengambil spesifikasi dari PO sebelumnya...' }}
            </q-banner>
            <q-input
              v-model.number="form.targetQuantity"
              outlined
              type="number"
              min="0"
              label="Qty PO"
              hint="Jumlah screw sesuai PO" />
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-input
                  v-model.number="form.price"
                  outlined
                  type="number"
                  min="0"
                  step="0.000001"
                  label="Price"
                  :rules="[nonNegative]"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model="form.scheduleDelivery"
                  outlined
                  type="date"
                  label="Schedule Delivery"
                />
              </div></div></q-card-section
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
  targetQuantity: number;
  price: number | null;
  scheduleDelivery: string | null;
  totalDelivered: number;
  finishGood: number;
  doNumbers: string[];
  remainingQuantity: number;
  amount: number | null;
  [key: string]: unknown;
};
type ProductionForm = Omit<ProductionInput, 'customerIds' | 'productId'> & {
  productId: number | null;
  customerId: number | null;
};
type SelectOption = { label: string; value: number };
const inventoryStore = useInventoryStore();
const customerStore = useCustomerStore();
const productionStore = useProductionStore();
const selectedCustomer = ref<string | null>(null);
const selectedStatus = ref<string | null>(null);
const search = ref('');
const dialogOpen = ref(false);
const editingId = ref<number | null>(null);
const isSaving = ref(false);
const isInitializingForm = ref(false);
const isLoadingTemplate = ref(false);
const templateMessage = ref('');
let templateRequestId = 0;
const deleteDialogOpen = ref(false);
const deleteTarget = ref<ProductionOrder | null>(null);
const isDeleting = ref(false);
const formLoading = ref(false);
const statusOptions = ['OPEN', 'DELIVERED', 'OVER_DELIVERED'];
const form = reactive<ProductionForm>({
  productId: null,
  poNumber: '',
  customerId: null,
  wireSteel: '',
  pcsKg: 0,
  targetQuantity: undefined,
  price: null,
  scheduleDelivery: null,
});
const customerOptions = computed(() =>
  [...new Set(productionStore.orders.flatMap((order) => order.customerNames))].map((name) => ({
    label: name,
    value: name,
  })),
);
const productOptions = computed<SelectOption[]>(() =>
  inventoryStore.products.map((product) => ({
    label: product.sku ? `${product.sku} — ${product.name}` : product.name,
    value: product.id,
  })),
);
const visibleProductOptions = ref<SelectOption[]>([]);
watch(
  productOptions,
  (options) => {
    visibleProductOptions.value = options;
  },
  { immediate: true },
);
const selectedProduct = computed(() =>
  form.productId === null ? undefined : inventoryStore.product(form.productId),
);
const customerSelectOptions = computed(() =>
  customerStore.customers.map((customer) => ({
    label: customer.customerCode ? `${customer.customerCode} — ${customer.name}` : customer.name,
    value: customer.id,
  })),
);
const poOptions = computed(() => {
  if (form.productId === null || form.customerId === null) return [];

  return [
    ...new Set(
      productionStore.orders
        .filter(
          (order) =>
            Number(order.productId) === Number(form.productId) &&
            (Number(order.customerId) === Number(form.customerId) ||
              order.customerIds.some(
                (customerId) => Number(customerId) === Number(form.customerId),
              )),
        )
        .map((order) => order.poNumber?.trim())
        .filter((poNumber): poNumber is string => Boolean(poNumber)),
    ),
  ];
});
const poSearch = ref('');
const poInputValue = ref('');
const poInputDirty = ref(false);
const filteredPoOptions = computed(() => {
  const needle = poSearch.value.trim().toLowerCase();
  return needle
    ? poOptions.value.filter((poNumber) => poNumber.toLowerCase().includes(needle))
    : poOptions.value;
});
function filterPoNumbers(value: string, update: (callback: () => void) => void) {
  update(() => {
    poSearch.value = value;
    poInputValue.value = value;
    poInputDirty.value = true;
  });
}
function handlePoNumberSelection(value: string | null) {
  if (value !== null) {
    poInputValue.value = value;
    poInputDirty.value = false;
  }
}
function commitPoNumberInput() {
  if (!poInputDirty.value) return;
  form.poNumber = poInputValue.value.trim();
  poInputDirty.value = false;
}
function handleNewPoNumber(
  value: string,
  done: (value?: string, mode?: 'add' | 'add-unique' | 'toggle') => void,
) {
  const poNumber = value.trim();
  if (poNumber) {
    poInputValue.value = poNumber;
    poInputDirty.value = false;
    done(poNumber, 'add-unique');
  } else done();
}
function filterProducts(value: string, update: (callback: () => void) => void) {
  update(() => {
    const needle = value.trim().toLowerCase();
    visibleProductOptions.value = needle
      ? productOptions.value.filter((option) => option.label.toLowerCase().includes(needle))
      : productOptions.value;
  });
}
const filteredOrders = computed(() => {
  const query = search.value.trim().toLowerCase();
  return productionStore.orders.flatMap((order) => {
    if (selectedCustomer.value && !order.customerNames.includes(selectedCustomer.value)) return [];
    if (selectedStatus.value && order.deliveryStatus !== selectedStatus.value) return [];
    const partModel = order.product.sku || order.product.name;
    const searchable = `${order.poNumber} ${order.customerNames.join(' ')} ${partModel} ${order.wireSteel} ${order.doNumbers.join(' ')}`;
    if (query && !searchable.toLowerCase().includes(query)) return [];
    return [{ order, partModel }];
  });
});
const columns = computed(() => [
  { name: 'customer', label: 'Customer', field: 'customer', align: 'left' as const },
  { name: 'poNumber', label: 'PO', field: 'poNumber', align: 'left' as const },
  { name: 'partModel', label: 'Part / Model', field: 'partModel', align: 'left' as const },
  { name: 'wireSteel', label: 'Wire Steel', field: 'wireSteel', align: 'left' as const },
  { name: 'targetQuantity', label: 'Qty PO', field: 'targetQuantity', align: 'right' as const },
  { name: 'price', label: 'Price', field: 'price', align: 'right' as const },
  {
    name: 'scheduleDelivery',
    label: 'Schedule Delivery',
    field: 'scheduleDelivery',
    align: 'left' as const,
  },
  {
    name: 'totalDelivered',
    label: 'Total Delivered',
    field: 'totalDelivered',
    align: 'right' as const,
  },
  { name: 'finishGood', label: 'Finish Good', field: 'finishGood', align: 'right' as const },
  { name: 'doNumbers', label: 'No. DO', field: 'doNumbers', align: 'left' as const },
  {
    name: 'remainingQuantity',
    label: 'Sisa PO / Return',
    field: 'remainingQuantity',
    align: 'right' as const,
  },
  { name: 'amount', label: 'Amount', field: 'amount', align: 'right' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
]);
const rows = computed<ProductionTableRow[]>(() => {
  return filteredOrders.value.map(({ order, partModel }) => {
    return {
      id: order.id,
      order,
      customer: order.customer,
      poNumber: order.poNumber,
      partModel,
      wireSteel: order.wireSteel,
      targetQuantity: order.targetQuantity,
      price: order.price,
      scheduleDelivery: order.scheduleDelivery,
      totalDelivered: order.totalDelivered,
      finishGood: order.finishGood,
      doNumbers: order.doNumbers,
      remainingQuantity: order.remainingQuantity,
      amount: order.amount,
    };
  });
});
const required = (value: string) => Boolean(value?.trim()) || 'Wajib diisi';
const nonNegative = (value: number | null) =>
  value === null || (Number.isFinite(value) && value >= 0) || 'Price tidak boleh negatif';
function resetForm() {
  templateRequestId += 1;
  isLoadingTemplate.value = false;
  templateMessage.value = '';
  poSearch.value = '';
  poInputValue.value = '';
  poInputDirty.value = false;
  Object.assign(form, {
    productId: null,
    poNumber: '',
    customerId: null,
    wireSteel: '',
    pcsKg: 0,
    targetQuantity: undefined,
    price: null,
    scheduleDelivery: null,
  });
}
async function openAddDialog() {
  editingId.value = null;
  resetForm();
  formLoading.value = true;
  try {
    await Promise.all([
      inventoryStore.loadProducts(),
      customerStore.load(),
      productionStore.load(true),
    ]);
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
watch(
  [() => form.productId, () => form.customerId],
  async ([productId, customerId], [previousProductId, previousCustomerId]) => {
    if (isInitializingForm.value) return;

    if (productId !== previousProductId && productId === null) {
      form.customerId = null;
    } else if (productId !== previousProductId && customerId === null) {
      const defaultCustomerId = selectedProduct.value?.customerId;
      if (defaultCustomerId) {
        form.customerId = defaultCustomerId;
        // The nested watcher triggered by this assignment owns the final pair.
        // Do not invalidate its request from this callback's stale snapshot.
        return;
      }
    }

    if (productId !== previousProductId || customerId !== previousCustomerId) {
      // A PO belongs to the selected product/customer pair. Clear the old
      // selection, but never validate or mutate the text while it is typed.
      form.poNumber = '';
      poSearch.value = '';
      poInputValue.value = '';
      poInputDirty.value = false;
      templateRequestId += 1;
      const requestId = templateRequestId;
      isLoadingTemplate.value = false;
      templateMessage.value = '';
      if (editingId.value !== null || productId === null || customerId === null) return;

      form.wireSteel = '';
      form.pcsKg = 0;
      form.price = null;
      isLoadingTemplate.value = true;
      try {
        const template = await productionStore.getLatestTemplate(customerId, productId);
        if (requestId !== templateRequestId) return;
        const specificationStillEmpty =
          form.wireSteel === '' && form.pcsKg === 0 && form.price === null;
        if (template && specificationStillEmpty) {
          form.wireSteel = template.wireSteel;
          form.pcsKg = template.pcsPerKg;
          form.price = template.price;
          templateMessage.value = 'Spesifikasi otomatis diambil dari PO sebelumnya.';
        } else if (template) {
          templateMessage.value =
            'Template tersedia, tetapi input spesifikasi manual dipertahankan.';
        } else {
          templateMessage.value =
            'Belum ada PO sebelumnya untuk kombinasi ini. Isi spesifikasi manual.';
        }
      } catch (error) {
        if (requestId === templateRequestId) {
          templateMessage.value = '';
          Notify.create({
            type: 'warning',
            message: error instanceof Error ? error.message : 'Template PO gagal diambil.',
            icon: 'warning',
          });
        }
      } finally {
        if (requestId === templateRequestId) isLoadingTemplate.value = false;
      }
    }
  },
  { flush: 'sync' },
);
async function openEditDialog(order: ProductionOrder) {
  formLoading.value = true;
  try {
    await Promise.all([customerStore.load(), productionStore.load(true)]);
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Data customer gagal dimuat.',
      icon: 'error',
    });
    return;
  } finally {
    formLoading.value = false;
  }
  editingId.value = order.id;
  isInitializingForm.value = true;
  try {
    Object.assign(form, {
      productId: order.productId,
      poNumber: order.poNumber,
      customerId: order.customerId ?? order.customerIds[0] ?? null,
      wireSteel: order.wireSteel,
      pcsKg: order.pcsKg,
      targetQuantity: order.targetQuantity,
      price: order.price,
      scheduleDelivery: order.scheduleDelivery,
    });
    poSearch.value = '';
    poInputValue.value = order.poNumber;
    poInputDirty.value = false;
  } finally {
    isInitializingForm.value = false;
  }
  dialogOpen.value = true;
}
function openDeleteDialog(order: ProductionOrder) {
  deleteTarget.value = order;
  deleteDialogOpen.value = true;
}
function closeDeleteDialog() {
  if (isDeleting.value) return;
  deleteDialogOpen.value = false;
  deleteTarget.value = null;
}
async function deleteOrder() {
  if (!deleteTarget.value || isDeleting.value) return;
  isDeleting.value = true;
  try {
    await productionStore.deleteOrder(deleteTarget.value.id);
    Notify.create({ type: 'positive', message: 'PO berhasil dihapus.', icon: 'check_circle' });
    deleteDialogOpen.value = false;
    deleteTarget.value = null;
  } catch (error) {
    Notify.create({
      type: 'negative',
      message:
        error instanceof Error && error.message.includes('related transactions')
          ? 'PO tidak dapat dihapus karena sudah memiliki transaksi.'
          : error instanceof Error
            ? error.message
            : 'PO gagal dihapus.',
      icon: 'error',
    });
  } finally {
    isDeleting.value = false;
  }
}
async function saveOrder() {
  if (isSaving.value) return;
  commitPoNumberInput();
  isSaving.value = true;
  try {
    if (form.productId === null) throw new Error('Part / Model wajib dipilih');
    if (form.customerId === null) throw new Error('Customer wajib dipilih');
    const { customerId, productId, ...orderFields } = form;
    const input: ProductionInput = {
      ...orderFields,
      productId,
      customerIds: [customerId],
    };
    if (editingId.value === null) await productionStore.addOrder(input);
    else await productionStore.updateOrder(editingId.value, input);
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
function formatNumber(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : value.toLocaleString('id-ID');
}
function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}-${month}-${year}` : value;
}
function statusColor(status: ProductionOrder['deliveryStatus']) {
  return status === 'OVER_DELIVERED' ? 'negative' : status === 'DELIVERED' ? 'positive' : 'primary';
}
function remainingClass(status: ProductionOrder['deliveryStatus']) {
  return status === 'OVER_DELIVERED' ? 'text-negative text-weight-bold' : '';
}
onMounted(() => {
  void productionStore.load();
});
</script>

<style scoped>
.table-toolbar {
  display: flex;
  flex-wrap: nowrap;
  gap: 12px;
  align-items: center;
  width: 100%;
  min-width: max-content;
}
:deep(.q-table__top) {
  flex-wrap: nowrap;
  overflow-x: auto;
}
.production-search {
  flex: 1 1 360px;
  min-width: 280px;
}
.production-filter {
  flex: 0 0 150px;
}
.production-customer-filter {
  flex: 0 0 190px;
}
.do-list {
  line-height: 1.6;
}
</style>
