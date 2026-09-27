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
              v-model="productForm.customerId"
              outlined
              emit-value
              map-options
              clearable
              label="Customer"
              :options="customerOptions"
              :disable="isSaving"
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
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Notify } from 'quasar';
import { useRouter } from 'vue-router';
import { useInventoryStore } from '@/stores/inventory';
import type { Product } from '@/types/domain';
import ProductSearchBar from '@/components/ProductSearchBar.vue';

const store = useInventoryStore();
const router = useRouter();
const search = ref('');
const status = ref<string | null>(null);
const dialogOpen = ref(false);
const isSaving = ref(false);
const editingProductId = ref<number | null>(null);
const isEditing = computed(() => editingProductId.value !== null);
const statuses = ['Tersedia', 'Habis'];
const customerOptions = computed(() =>
  store.customers.map((customer) => ({ label: customer.name, value: customer.id })),
);
const productForm = reactive<
  Pick<
    Product,
    | 'sku'
    | 'name'
    | 'spec'
    | 'customer'
    | 'customerId'
    | 'category'
    | 'unit'
    | 'minStock'
    | 'price'
    | 'description'
    | 'initialStock'
  >
>({
  sku: '',
  name: '',
  spec: '',
  customer: '',
  customerId: null,
  category: '',
  unit: 'PCS',
  minStock: 0,
  price: 0,
  description: '',
  initialStock: 0,
});
const filtered = computed(() =>
  store.productRows.filter((product) => {
    const haystack = `${product.sku} ${product.spec} ${product.customer}`.toLowerCase();
    const matchesSearch = !search.value || haystack.includes(search.value.toLowerCase());
    const matchesStatus =
      !status.value || (status.value === 'Tersedia' ? product.stock > 0 : product.stock === 0);
    return matchesSearch && matchesStatus;
  }),
);
const requiredRule = (value: string) => Boolean(value?.trim()) || 'This field is required';
const nonNegativeRule = (value: number) =>
  (Number.isFinite(value) && value >= 0) || 'Value cannot be negative';
const resetForm = () =>
  Object.assign(productForm, {
    sku: '',
    name: '',
    spec: '',
    customer: '',
    customerId: null,
    category: '',
    unit: 'PCS',
    minStock: 0,
    price: 0,
    description: '',
    initialStock: 0,
  });
const uniqueCodeRule = (value: string) =>
  !store.products.some(
    (product) =>
      product.id !== editingProductId.value &&
      product.sku.trim().toLowerCase() === value.trim().toLowerCase(),
  ) || 'Product code must be unique';
const openCreateDialog = () => {
  editingProductId.value = null;
  resetForm();
  dialogOpen.value = true;
};
const openEditDialog = (productId: number) => {
  const product = store.products.find((item) => item.id === productId);
  if (!product) return;
  editingProductId.value = productId;
  Object.assign(productForm, {
    sku: product.sku,
    name: product.name,
    spec: product.spec,
    customer: product.customer,
    customerId: product.customerId,
    category: product.category,
    unit: product.unit,
    minStock: product.minStock,
    price: product.price,
    description: product.description,
    initialStock: product.initialStock,
  });
  dialogOpen.value = true;
};
const submitProduct = async () => {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    if (editingProductId.value === null) {
      await store.addProduct({ ...productForm });
      Notify.create({
        type: 'positive',
        message: 'Product added successfully',
        icon: 'check_circle',
      });
    } else {
      await store.updateProduct(editingProductId.value, { ...productForm });
      Notify.create({
        type: 'positive',
        message: 'Product updated successfully',
        icon: 'check_circle',
      });
    }
    dialogOpen.value = false;
    editingProductId.value = null;
    resetForm();
  } catch {
    Notify.create({
      type: 'negative',
      message: 'Failed to add product. Please check the form and try again.',
      icon: 'error',
    });
  } finally {
    isSaving.value = false;
  }
};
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
