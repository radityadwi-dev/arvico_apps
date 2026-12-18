import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '@/services/api';
import type { Product, Transaction } from '@/types/domain';
import { isLowStock } from '@/utils/stock';

type ProductResponse = Omit<Product, 'stock'> & {
  currentStock: number;
};
const mapProduct = (value: ProductResponse): Product => ({
  ...value,
  description: value.description,
  stock: value.currentStock,
});

export const useInventoryStore = defineStore('inventory', () => {
  const products = ref<Product[]>([]);
  const transactions = ref<Transaction[]>([]);
  const loading = ref(false);
  const transactionHistoryLoading = ref(false);
  const error = ref<string | null>(null);
  let productsLoaded = false;
  let transactionsLoaded = false;
  let transactionHistoryRequestId = 0;
  async function loadProducts(force = false) {
    if (productsLoaded && !force) return;
    loading.value = true;
    try {
      products.value = (await api.get<ProductResponse[]>('/api/products')).map(mapProduct);
      productsLoaded = true;
    } finally {
      loading.value = false;
    }
  }
  async function loadTransactions(force = false) {
    if (transactionsLoaded && !force) return;
    transactions.value = await api.get<Transaction[]>('/api/transactions');
    transactionsLoaded = true;
  }
  async function loadTransactionHistory(filters: {
    productId?: number | undefined;
    date?: string | undefined;
    search?: string | undefined;
    page: number;
    limit: number;
  }) {
    const query = new URLSearchParams({
      page: String(filters.page),
      limit: String(filters.limit),
    });
    if (filters.productId !== undefined) query.set('productId', String(filters.productId));
    if (filters.date) query.set('date', filters.date);
    if (filters.search?.trim()) query.set('search', filters.search.trim());
    const requestId = ++transactionHistoryRequestId;
    transactionHistoryLoading.value = true;
    try {
      return await api.getWithMeta<Transaction[]>(`/api/transactions?${query.toString()}`);
    } finally {
      if (requestId === transactionHistoryRequestId) transactionHistoryLoading.value = false;
    }
  }
  async function load() {
    if (loading.value) return;
    loading.value = true;
    error.value = null;
    try {
      await Promise.all([loadProducts(), loadTransactions()]);
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal mengambil data dari server.';
      throw cause;
    } finally {
      loading.value = false;
    }
  }
  async function ensureLoaded() {
    await loadProducts();
  }
  const productRows = computed(() => products.value);
  const totalProducts = computed(() => products.value.length);
  const totalStock = computed(() =>
    products.value.reduce((sum, product) => sum + product.stock, 0),
  );
  const lowStockProducts = computed(() =>
    products.value.filter((p) => isLowStock(p.stock, p.minStock)),
  );
  const availableProducts = computed(() => products.value.filter((p) => p.stock > 0));
  const outOfStockProducts = computed(() => products.value.filter((p) => p.stock === 0));
  const recentTransactions = computed(() =>
    transactions.value
      .slice()
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id),
  );
  const product = (id: number) => products.value.find((item) => item.id === id);
  async function addProduct(
    input: Pick<
      Product,
      'sku' | 'name' | 'spec' | 'unit' | 'initialStock' | 'category' | 'minStock' | 'price'
    > & {
      customerId?: number | null;
      description: string;
    },
  ) {
    const payload = {
      sku: input.sku,
      name: input.name,
      spec: input.spec,
      description: input.description,
      category: input.category,
      minStock: input.minStock,
      price: input.price,
      customerId: input.customerId ?? null,
      initialStock: input.initialStock,
      unit: input.unit,
    };
    const created = await api.post<ProductResponse>('/api/products', payload);
    products.value.push(mapProduct(created));
    return created;
  }
  async function updateProduct(
    id: number,
    input: Pick<
      Product,
      'sku' | 'name' | 'spec' | 'unit' | 'initialStock' | 'category' | 'minStock' | 'price'
    > & {
      customerId?: number | null;
      description: string;
    },
  ) {
    const updated = await api.put<ProductResponse>(`/api/products/${id}`, {
      sku: input.sku,
      name: input.name,
      spec: input.spec,
      description: input.description,
      category: input.category,
      minStock: input.minStock,
      price: input.price,
      customerId: input.customerId ?? null,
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
  async function deleteTransaction(id: number) {
    await api.delete(`/api/transactions/${id}`);
    transactions.value = transactions.value.filter((transaction) => transaction.id !== id);
    await loadProducts(true);
  }
  async function deleteProduct(id: number) {
    await api.delete(`/api/products/${id}`);
    products.value = products.value.filter((product) => product.id !== id);
  }
  return {
    products,
    transactions,
    productRows,
    totalProducts,
    totalStock,
    lowStockProducts,
    availableProducts,
    outOfStockProducts,
    recentTransactions,
    loading,
    transactionHistoryLoading,
    error,
    load,
    loadProducts,
    loadTransactions,
    loadTransactionHistory,
    ensureLoaded,
    addProduct,
    updateProduct,
    deleteProduct,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    product,
  };
});
