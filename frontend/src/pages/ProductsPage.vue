<template>
  <q-page class="page-wrap">
    <div class="page-heading">
      <div>
        <div class="eyebrow">CATALOG</div>
        <h1>Products</h1>
        <p>Manage your products and monitor stock levels.</p>
      </div>
      <q-btn
        unelevated
        color="primary"
        icon="add"
        label="Add product"
        no-caps
        @click="openCreateDialog"
      />
    </div>

    <ProductSearchBar v-model="search" v-model:category-value="status" :categories="statuses" />
    <q-card flat bordered class="panel q-mt-lg">
      <q-table
        flat
        :rows="filtered"
        :columns="columns"
        row-key="id"
        :pagination="{ rowsPerPage: 8 }"
        class="data-table"
      >
        <template #body-cell-name="props">
          <q-td :props="props"
            ><div class="product-link">
              <strong>{{ props.row.name }}</strong
              ><span>{{ props.row.sku }}</span>
            </div></q-td
          >
        </template>
        <template #body-cell-stock="props">
          <q-td :props="props"
            ><span :class="props.value === 0 ? 'stock-low' : 'stock-good'"
              >{{ props.value.toLocaleString('id-ID') }} {{ props.row.unit }}</span
            ></q-td
          >
        </template>
        <template #body-cell-customer="props">
          <q-td :props="props">{{ customerStore.getName(props.row.customerId) || '—' }}</q-td>
        </template>
        <template #body-cell-actions="props">
          <q-td :props="props">
            <q-btn
              flat
              round
              dense
              icon="more_horiz"
              color="grey-7"
              aria-label="Menu aksi produk"
              @click.stop
            >
              <q-menu anchor="bottom right" self="top right">
                <q-list style="min-width: 150px">
                  <q-item v-close-popup clickable @click.stop="viewDetail(props.row.id)">
                    <q-item-section avatar
                      ><q-icon name="visibility" color="primary"
                    /></q-item-section>
                    <q-item-section>Lihat Detail</q-item-section>
                  </q-item>
                  <q-item v-close-popup clickable @click.stop="openEditDialog(props.row.id)">
                    <q-item-section avatar><q-icon name="edit" color="primary" /></q-item-section>
                    <q-item-section>Edit product</q-item-section>
                  </q-item>
                  <q-item v-close-popup clickable @click.stop="confirmDelete(props.row)">
                    <q-item-section avatar
                      ><q-icon name="delete" color="negative"
                    /></q-item-section>
                    <q-item-section>Delete product</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-btn>
          </q-td>
        </template>
      </q-table>
    </q-card>

    <q-dialog v-model="dialogOpen" persistent>
      <q-card style="width: 640px; max-width: 95vw">
        <q-card-section
          ><div class="text-h6">{{ isEditing ? 'Edit product' : 'Add product' }}</div>
          <div class="muted">
            {{
              isEditing ? 'Update product information.' : 'Add a product to your inventory catalog.'
            }}
          </div></q-card-section
        >
        <q-form @submit.prevent="submitProduct">
          <q-card-section class="q-gutter-y-md">
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-input
                  v-model="productForm.sku"
                  outlined
                  label="Product code *"
                  :disable="isSaving"
                  :rules="[requiredRule, uniqueCodeRule]"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model="productForm.name"
                  outlined
                  label="Product name *"
                  :disable="isSaving"
                  :rules="[requiredRule]"
                />
              </div>
            </div>
            <div class="row q-col-gutter-md q-mb-md">
              <div class="col-12 col-md-6">
                <q-input v-model="productForm.unit" outlined label="Unit" :disable="isSaving" />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model="productForm.category"
                  outlined
                  label="Category"
                  :disable="isSaving"
                />
              </div>
            </div>
            <div class="row q-col-gutter-md q-mb-md">
              <div class="col-12 col-md-6">
                <q-input
                  v-model.number="productForm.initialStock"
                  outlined
                  type="number"
                  label="Initial stock"
                  hint="Opening quantity when this product is added"
                  :disable="isSaving"
                  :rules="[nonNegativeRule]"
                />
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model.number="productForm.minStock"
                  outlined
                  type="number"
                  label="Minimum stock"
                  hint="Alert threshold"
                  :disable="isSaving"
                  :rules="[nonNegativeRule]"
                />
              </div>
            </div>
            <q-input v-model="productForm.spec" outlined label="Spec / Model" :disable="isSaving" />
            <q-select
              v-model="customerSelection"
              outlined
              emit-value
              map-options
              label="Customer"
              :options="customerOptions"
              option-label="label"
              option-value="value"
              use-input
              fill-input
              hide-selected
              input-debounce="0"
              :loading="customerStore.loading || creatingCustomer"
              :disable="isSaving || creatingCustomer"
              clearable
              @filter="handleCustomerFilter"
              @update:model-value="handleCustomerSelection"
              @popup-show="traceCustomerPopup('SHOW')"
              @popup-hide="traceCustomerPopup('HIDE')"
              @focus="traceCustomerPopup('FOCUS')"
              @blur="traceCustomerPopup('BLUR')"
            />
            <q-input
              v-model.number="productForm.price"
              outlined
              type="number"
              label="Price"
              :disable="isSaving"
              :rules="[nonNegativeRule]"
            />
            <q-input
              v-model="productForm.description"
              outlined
              type="textarea"
              label="Description"
              autogrow
              :disable="isSaving"
            />
          </q-card-section>
          <q-card-actions align="right" class="q-pa-md"
            ><q-btn
              flat
              label="Cancel"
              no-caps
              :disable="isSaving"
              @click="dialogOpen = false" /><q-btn
              unelevated
              color="primary"
              :label="isEditing ? 'Save changes' : 'Add product'"
              type="submit"
              no-caps
              :loading="isSaving"
              :disable="isSaving"
          /></q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
    <q-dialog v-model="deleteDialogOpen" persistent>
      <q-card style="width: 520px; max-width: 95vw">
        <q-card-section>
          <div class="text-h6">Hapus Barang?</div>
          <div class="q-mt-md"><strong>SKU:</strong> {{ deleteTarget?.sku }}</div>
          <div><strong>Nama:</strong> {{ deleteTarget?.name }}</div>
          <p class="q-mt-md q-mb-none">Apakah Anda yakin ingin menghapus barang ini?</p>
          <q-banner rounded class="q-mt-md bg-orange-1 text-orange-10">
            Data akan dihapus. Jika barang memiliki transaksi atau PO, data terkait akan diperiksa
            dan barang tidak akan dihapus.
          </q-banner>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Tidak" no-caps @click="closeDeleteDialog" />
          <q-btn unelevated color="negative" label="Lanjutkan" no-caps @click="deleteStep = 2" />
        </q-card-actions>
      </q-card>
    </q-dialog>
    <q-dialog v-model="deleteStepTwoOpen" persistent>
      <q-card style="width: 520px; max-width: 95vw">
        <q-card-section>
          <div class="text-h6">Konfirmasi Penghapusan</div>
          <p class="q-mt-md">Untuk melanjutkan, ketik SKU:</p>
          <div class="text-weight-bold q-mb-sm">{{ deleteTarget?.sku }}</div>
          <q-input v-model="deleteSkuConfirmation" outlined autofocus :disable="isDeleting" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Batal" no-caps :disable="isDeleting" @click="closeDeleteDialog" />
          <q-btn
            unelevated
            color="negative"
            label="Hapus Permanen"
            no-caps
            :loading="isDeleting"
            :disable="deleteSkuConfirmation !== deleteTarget?.sku || isDeleting"
            @click="deleteProduct"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Notify } from 'quasar';
import { useRouter } from 'vue-router';
import { useInventoryStore } from '@/stores/inventory';
import { useCustomerStore } from '@/stores/customers';
import type { Product } from '@/types/domain';
import ProductSearchBar from '@/components/ProductSearchBar.vue';

const store = useInventoryStore();
const customerStore = useCustomerStore();
const router = useRouter();
const search = ref('');
const status = ref<string | null>(null);
const dialogOpen = ref(false);
const isSaving = ref(false);
const editingProductId = ref<number | null>(null);
const isEditing = computed(() => editingProductId.value !== null);
const statuses = ['Tersedia', 'Habis'];
const productForm = reactive({
  sku: '',
  name: '',
  spec: '',
  customerId: null as number | string | null,
  category: '',
  unit: 'PCS',
  minStock: 0,
  price: 0,
  description: '',
  initialStock: 0,
});
const customerSelection = ref<number | string | null>(null);
const customerSearch = ref('');
const creatingCustomer = ref(false);
const createCustomerValue = '__create_customer__';
const traceCustomerSelectionSet = (newValue: number | string | null, source: string) => {
  console.log(`[CUSTOMER TRACE] ${source}`);
  console.log('[CUSTOMER TRACE] BEFORE:', customerSelection.value);
  console.log('[CUSTOMER TRACE] SET TO:', newValue);
  customerSelection.value = newValue;
  console.log('[CUSTOMER TRACE] AFTER:', customerSelection.value);
};
watch(customerSelection, (newValue, oldValue) => {
  console.log('[CUSTOMER TRACE] WATCH:', { oldValue, newValue });
});
const handleCustomerFilter = (value: string) => {
  console.log('[CUSTOMER TRACE] FILTER BEFORE:', {
    customerSearch: customerSearch.value,
    customerSelection: customerSelection.value,
  });
  customerSearch.value = value;
  console.log('[CUSTOMER TRACE] FILTER AFTER:', {
    customerSearch: customerSearch.value,
    customerSelection: customerSelection.value,
  });
};
const traceCustomerPopup = (event: string) => {
  console.log(`[CUSTOMER TRACE] QSELECT ${event}:`, {
    customerSelection: customerSelection.value,
    customerSearch: customerSearch.value,
  });
};
const customerOptions = computed(() => {
  const query = customerSearch.value.trim().toLowerCase();
  const options: Array<{ label: string; value: number | string }> = customerStore.options.filter(
    (option) => option.label.toLowerCase().includes(query),
  );
  if (query && !customerStore.customers.some((customer) => customer.name.toLowerCase() === query))
    options.push({
      label: `+ Tambah "${customerSearch.value.trim()}"`,
      value: createCustomerValue,
    });
  return options;
});
const deleteDialogOpen = ref(false);
const deleteStep = ref<1 | 2>(1);
const deleteStepTwoOpen = computed({
  get: () => deleteStep.value === 2,
  set: (value: boolean) => {
    if (!value) closeDeleteDialog();
  },
});
const deleteTarget = ref<Product | null>(null);
const deleteSkuConfirmation = ref('');
const isDeleting = ref(false);
const filtered = computed(() =>
  store.productRows.filter((product) => {
    const haystack =
      `${product.sku} ${product.spec} ${customerStore.getName(product.customerId)}`.toLowerCase();
    const matchesSearch = !search.value || haystack.includes(search.value.toLowerCase());
    const matchesStatus =
      !status.value || (status.value === 'Tersedia' ? product.stock > 0 : product.stock === 0);
    return matchesSearch && matchesStatus;
  }),
);
const requiredRule = (value: string) => Boolean(value?.trim()) || 'This field is required';
const nonNegativeRule = (value: number) =>
  (Number.isFinite(value) && value >= 0) || 'Value cannot be negative';
const resetForm = () => {
  console.log('[CUSTOMER TRACE] resetForm BEFORE:', {
    customerSelection: customerSelection.value,
    productFormCustomerId: productForm.customerId,
  });
  Object.assign(productForm, {
    sku: '',
    name: '',
    spec: '',
    customerId: null,
    category: '',
    unit: 'PCS',
    minStock: 0,
    price: 0,
    description: '',
    initialStock: 0,
  });
  console.log('[CUSTOMER TRACE] resetForm AFTER:', {
    customerSelection: customerSelection.value,
    productFormCustomerId: productForm.customerId,
  });
};
const uniqueCodeRule = (value: string) =>
  !store.products.some(
    (product) => product.id !== editingProductId.value && product.sku.trim() === value.trim(),
  ) || 'Product code must be unique';
const openCreateDialog = async () => {
  console.log('[CUSTOMER TRACE] openCreateDialog BEFORE:', customerSelection.value);
  editingProductId.value = null;
  resetForm();
  traceCustomerSelectionSet(null, 'openCreateDialog reset');
  customerSearch.value = '';
  await customerStore.load();
  dialogOpen.value = true;
  console.log('[CUSTOMER TRACE] openCreateDialog AFTER:', customerSelection.value);
};
const openEditDialog = async (productId: number) => {
  const product = store.products.find((item) => item.id === productId);
  if (!product) return;
  console.log('[CUSTOMER TRACE] openEditDialog BEFORE:', customerSelection.value);
  editingProductId.value = productId;
  Object.assign(productForm, {
    sku: product.sku,
    name: product.name,
    spec: product.spec,
    customerId: product.customerId,
    category: product.category,
    unit: product.unit,
    minStock: product.minStock,
    price: product.price,
    description: product.description,
    initialStock: product.initialStock,
  });
  traceCustomerSelectionSet(product.customerId, 'openEditDialog load product customer');
  await customerStore.load();
  customerSearch.value = customerStore.getName(product.customerId);
  dialogOpen.value = true;
};
const handleCustomerSelection = async (value: number | string | null) => {
  console.log('[CUSTOMER TRACE] QSELECT UPDATE:', value);
  console.log('[CUSTOMER TRACE] QSELECT VALUE TYPEOF:', typeof value);
  console.log('[CUSTOMER TRACE] customerSelection AFTER QSELECT:', customerSelection.value);
  if (value !== createCustomerValue) return;
  const name = customerSearch.value.trim();
  creatingCustomer.value = true;
  try {
    const customer = await customerStore.createOrGet(name);
    traceCustomerSelectionSet(customer.id, 'handleCustomerSelection create customer');
    productForm.customerId = customer.id;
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
const normalizeCustomerId = (value: number | string | null): number | null => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};
const submitProduct = async () => {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    const customerId = normalizeCustomerId(customerSelection.value);
    console.log('[PRODUCT DEBUG] customerSelection:', customerSelection.value);
    console.log('[PRODUCT DEBUG] typeof:', typeof customerSelection.value);
    console.log('[PRODUCT DEBUG] normalized:', customerId);
    if (editingProductId.value === null) {
      const payload = {
        ...productForm,
        customerId,
      };
      console.log('[PRODUCT DEBUG] final payload before addProduct:', payload);
      await store.addProduct(payload);
      Notify.create({
        type: 'positive',
        message: 'Product added successfully',
        icon: 'check_circle',
      });
    } else {
      const payload = {
        ...productForm,
        customerId,
      };
      console.log('[PRODUCT DEBUG] final payload before updateProduct:', payload);
      await store.updateProduct(editingProductId.value, payload);
      Notify.create({
        type: 'positive',
        message: 'Product updated successfully',
        icon: 'check_circle',
      });
    }
    dialogOpen.value = false;
    editingProductId.value = null;
    resetForm();
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Failed to save product.',
      icon: 'error',
    });
  } finally {
    isSaving.value = false;
  }
};
const confirmDelete = (product: Product) => {
  deleteTarget.value = product;
  deleteSkuConfirmation.value = '';
  deleteStep.value = 1;
  deleteDialogOpen.value = true;
};
const closeDeleteDialog = () => {
  deleteDialogOpen.value = false;
  deleteStep.value = 1;
  deleteTarget.value = null;
  deleteSkuConfirmation.value = '';
};
const deleteProduct = async () => {
  if (!deleteTarget.value || deleteSkuConfirmation.value !== deleteTarget.value.sku) return;
  isDeleting.value = true;
  try {
    await store.deleteProduct(deleteTarget.value.id);
    Notify.create({
      type: 'positive',
      message: 'Product deleted successfully',
      icon: 'check_circle',
    });
    closeDeleteDialog();
  } catch (error) {
    Notify.create({
      type: 'negative',
      message: error instanceof Error ? error.message : 'Product gagal dihapus.',
      icon: 'error',
    });
  } finally {
    isDeleting.value = false;
  }
};
onMounted(() => {
  void store.loadProducts();
  void customerStore.load();
});
const viewDetail = (productId: number) => {
  void router.push(`/products/${productId}`);
};
const columns = [
  { name: 'name', label: 'Kode barang', field: 'name', align: 'left' as const, sortable: false },
  { name: 'spec', label: 'Spec / Model', field: 'spec', align: 'left' as const },
  { name: 'customer', label: 'Customer', field: 'customer', align: 'left' as const },
  { name: 'stock', label: 'Stok', field: 'stock', align: 'right' as const, sortable: true },
  {
    name: 'status',
    label: 'Status',
    field: (row: { stock: number }) => (row.stock > 0 ? 'Tersedia' : 'Habis'),
    align: 'right' as const,
  },
  { name: 'actions', label: '', field: 'actions', align: 'right' as const },
];
</script>
