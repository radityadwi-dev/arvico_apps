import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '@/services/api';
import type { Product, Transaction } from '@/types/domain';

type ProductResponse = Omit<
  Product,
  'customer' | 'category' | 'minStock' | 'price' | 'description' | 'stock'
> & { customer: { name: string } | null; currentStock: number };
const mapProduct = (value: ProductResponse): Product => ({
  ...value,
  customer: value.customer?.name ?? '',
  category: '',
  minStock: 0,
  price: 0,
  description: '',
  stock: value.currentStock,
});

export const useInventoryStore = defineStore('inventory', () => {
  const products = ref<Product[]>([]);
  const transactions = ref<Transaction[]>([]);
  const customers = ref<{ id: number; name: string }[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let loaded = false;
  async function load() {
    if (loading.value) return;
    loading.value = true;
    error.value = null;
    try {
      const [productData, transactionData, customerData] = await Promise.all([
        api.get<ProductResponse[]>('/api/products'),
        api.get<Transaction[]>('/api/transactions'),
        api.get<{ id: number; name: string }[]>('/api/customers'),
      ]);
      products.value = productData.map(mapProduct);
      transactions.value = transactionData;
      customers.value = customerData;
      loaded = true;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal mengambil data dari server.';
      throw cause;
    } finally {
      loading.value = false;
    }
  }
  async function ensureLoaded() {
    if (!loaded) await load();
  }
  const productRows = computed(() => products.value);
  const totalProducts = computed(() => products.value.length);
  const totalStock = computed(() =>
    products.value.reduce((sum, product) => sum + product.stock, 0),
  );
  const lowStockProducts = computed(() =>
    products.value.filter((p) => p.stock <= (p.minStock || 10)),
  );
  const availableProducts = computed(() => products.value.filter((p) => p.stock > 0));
  const outOfStockProducts = computed(() => products.value.filter((p) => p.stock === 0));
  const recentTransactions = computed(() =>
    transactions.value
      .slice()
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id),
  );
  const product = (id: number) => products.value.find((item) => item.id === id);
  function resolveCustomer(input: { customer?: string; customerId?: number | null }) {
    return (
      input.customerId ??
      customers.value.find(
        (customer) => customer.name.toLowerCase() === (input.customer ?? '').trim().toLowerCase(),
      )?.id ??
      null
    );
  }
  async function addProduct(
    input: Omit<Product, 'id' | 'stock' | 'currentStock' | 'customerId'> & {
      customerId?: number | null;
    },
  ) {
    const created = await api.post<ProductResponse>('/api/products', {
      sku: input.sku,
      name: input.name,
      spec: input.spec,
      customerId: resolveCustomer(input),
      initialStock: input.initialStock,
      unit: input.unit,
    });
    products.value.push(mapProduct(created));
    return created;
  }
  async function updateProduct(
    id: number,
    input: Omit<Product, 'id' | 'stock' | 'currentStock' | 'customerId'> & {
      customerId?: number | null;
    },
  ) {
    const updated = await api.put<ProductResponse>(`/api/products/${id}`, {
      sku: input.sku,
      name: input.name,
      spec: input.spec,
      customerId: resolveCustomer(input),
      initialStock: input.initialStock,
      unit: input.unit,
    });
    const index = products.value.findIndex((p) => p.id === id);
    if (index >= 0) products.value[index] = mapProduct(updated);
    return updated;
  }
  async function addTransaction(
    input: Omit<
      Transaction,
      'id' | 'createdAt' | 'updatedAt' | 'doNumber' | 'productionOrderId' | 'note'
    > & {
      doNumber?: string | undefined;
      productionOrderId?: number | undefined;
      note?: string | undefined;
    },
  ) {
    const created = await api.post<Transaction>('/api/transactions', {
      ...input,
      doNumber: input.doNumber || undefined,
      productionOrderId: input.productionOrderId || undefined,
      note: input.note || undefined,
    });
    transactions.value.unshift(created);
    await load();
    return created;
  }
  async function updateTransaction(
    id: number,
    input: Omit<
      Transaction,
      'id' | 'createdAt' | 'updatedAt' | 'doNumber' | 'productionOrderId' | 'note'
    > & {
      doNumber?: string | undefined;
      productionOrderId?: number | undefined;
      note?: string | undefined;
    },
  ) {
    const updated = await api.put<Transaction>(`/api/transactions/${id}`, {
      ...input,
      doNumber: input.doNumber || undefined,
      productionOrderId: input.productionOrderId || undefined,
      note: input.note || undefined,
    });
    const index = transactions.value.findIndex((t) => t.id === id);
    if (index >= 0) transactions.value[index] = updated;
    await load();
    return updated;
  }
  void load().catch(() => undefined);
  return {
    products,
    transactions,
    customers,
    productRows,
    totalProducts,
    totalStock,
    lowStockProducts,
    availableProducts,
    outOfStockProducts,
    recentTransactions,
    loading,
    error,
    load,
    ensureLoaded,
    addProduct,
    updateProduct,
    addTransaction,
    updateTransaction,
    product,
  };
});
