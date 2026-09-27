import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  products as seedProducts,
  transactions as seedTransactions,
  type Product,
  type Transaction,
} from '@/data/mockData';

export const PRODUCTS_STORAGE_KEY = 'inventory_products';
export const TRANSACTIONS_STORAGE_KEY = 'inventory_transactions';
export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

function cloneProducts() {
  return seedProducts.map((product) => ({ ...product }));
}

function cloneTransactions() {
  return seedTransactions.map((transaction) => ({ ...transaction }));
}

function readStorage<T>(
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: () => T,
): T {
  if (typeof window === 'undefined') return fallback();

  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      const value = fallback();
      window.localStorage.setItem(key, JSON.stringify(value));
      return value;
    }

    const value: unknown = JSON.parse(raw);
    if (isValid(value)) return value;
    console.warn(`[inventory] Invalid localStorage data for ${key}; using defaults.`);
  } catch (error) {
    console.warn(`[inventory] Could not read localStorage key ${key}; using defaults.`, error);
  }

  const value = fallback();
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`[inventory] Could not repair localStorage key ${key}.`, error);
  }
  return value;
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const product = value as Partial<Product>;
  return (
    Number.isInteger(product.id) &&
    typeof product.sku === 'string' &&
    typeof product.name === 'string' &&
    typeof product.spec === 'string' &&
    typeof product.customer === 'string' &&
    typeof product.category === 'string' &&
    typeof product.unit === 'string' &&
    Number.isFinite(product.minStock) &&
    Number.isFinite(product.price) &&
    typeof product.description === 'string' &&
    Number.isFinite(product.initialStock)
  );
}

function isTransaction(value: unknown): value is Transaction {
  if (!value || typeof value !== 'object') return false;
  const transaction = value as Partial<Transaction>;
  return (
    Number.isInteger(transaction.id) &&
    Number.isInteger(transaction.productId) &&
    (transaction.type === 'IN' || transaction.type === 'OUT') &&
    typeof transaction.quantity === 'number' &&
    Number.isFinite(transaction.quantity) &&
    transaction.quantity > 0 &&
    typeof transaction.date === 'string' &&
    (transaction.doNumber === undefined || typeof transaction.doNumber === 'string') &&
    (transaction.productionOrderId === undefined ||
      Number.isInteger(transaction.productionOrderId)) &&
    typeof transaction.note === 'string'
  );
}

function isProductList(value: unknown): value is Product[] {
  return (
    Array.isArray(value) &&
    value.length >= seedProducts.length &&
    value.every(isProduct) &&
    seedProducts.every((product, index) => value[index]?.id === product.id) &&
    new Set(value.map((product) => product.id)).size === value.length
  );
}

function isTransactionList(value: unknown): value is Transaction[] {
  return Array.isArray(value) && value.every(isTransaction);
}

export const useInventoryStore = defineStore('inventory', () => {
  const products = ref<Product[]>(readStorage(PRODUCTS_STORAGE_KEY, isProductList, cloneProducts));
  const transactions = ref<Transaction[]>(
    readStorage(TRANSACTIONS_STORAGE_KEY, isTransactionList, cloneTransactions),
  );

  function persist() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products.value));
      window.localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(transactions.value));
    } catch (error) {
      console.warn('[inventory] Could not persist inventory data to localStorage.', error);
    }
  }

  const stockByProduct = computed(() =>
    Object.fromEntries(
      products.value.map((product) => [
        product.id,
        product.initialStock +
          transactions.value
            .filter((transaction) => transaction.productId === product.id)
            .reduce(
              (stock, transaction) =>
                stock + (transaction.type === 'IN' ? transaction.quantity : -transaction.quantity),
              0,
            ),
      ]),
    ),
  );
  const productRows = computed(() =>
    products.value.map((product) => ({ ...product, stock: stockByProduct.value[product.id] ?? 0 })),
  );
  const totalProducts = computed(() => products.value.length);
  const totalStock = computed(() =>
    productRows.value.reduce((sum, product) => sum + product.stock, 0),
  );
  const lowStockThreshold = (product: Product) =>
    product.minStock > 0 ? product.minStock : DEFAULT_LOW_STOCK_THRESHOLD;
  const lowStockProducts = computed(() =>
    productRows.value.filter((product) => product.stock <= lowStockThreshold(product)),
  );
  const availableProducts = computed(() =>
    productRows.value.filter((product) => product.stock > 0),
  );
  const outOfStockProducts = computed(() =>
    productRows.value.filter((product) => product.stock === 0),
  );
  const recentTransactions = computed(() =>
    transactions.value.slice().sort((first, second) => {
      const dateDifference = Date.parse(second.date) - Date.parse(first.date);
      return dateDifference || second.id - first.id;
    }),
  );

  function validateProductInput(
    input: Omit<Product, 'id'>,
    currentId?: number,
  ): Omit<Product, 'id'> {
    const sku = input.sku.trim();
    const name = input.name.trim();
    if (!sku) throw new Error('Product code is required');
    if (!name) throw new Error('Product name is required');
    if (
      products.value.some(
        (product) =>
          product.id !== currentId && product.sku.trim().toLowerCase() === sku.toLowerCase(),
      )
    ) {
      throw new Error('Product code must be unique');
    }
    if (!Number.isFinite(input.initialStock) || input.initialStock < 0) {
      throw new Error('Initial stock cannot be negative');
    }
    if (!Number.isFinite(input.minStock) || input.minStock < 0) {
      throw new Error('Minimum stock cannot be negative');
    }
    if (!Number.isFinite(input.price) || input.price < 0)
      throw new Error('Price cannot be negative');
    return { ...input, sku, name };
  }

  function addProduct(input: Omit<Product, 'id'>) {
    const normalized = validateProductInput(input);
    const nextId = products.value.reduce((maxId, product) => Math.max(maxId, product.id), 0) + 1;
    products.value.push({ ...normalized, id: nextId });
    persist();
    return Promise.resolve();
  }

  function updateProduct(id: number, input: Omit<Product, 'id'>) {
    const index = products.value.findIndex((product) => product.id === id);
    if (index === -1) throw new Error('Product not found');
    const normalized = validateProductInput(input, id);
    products.value[index] = { ...normalized, id };
    persist();
    return Promise.resolve();
  }

  function validateTransactionInput(input: Omit<Transaction, 'id'>, existing?: Transaction) {
    if (
      !Number.isInteger(input.productId) ||
      !products.value.some((product) => product.id === input.productId)
    ) {
      throw new Error('Product not found');
    }
    if (input.type !== 'IN' && input.type !== 'OUT') throw new Error('Invalid transaction type');
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new Error('Quantity must be greater than zero');
    }
    if (!input.date || typeof input.date !== 'string') throw new Error('Date is required');
    if (typeof input.note !== 'string') throw new Error('Invalid transaction note');
    if (input.doNumber !== undefined && typeof input.doNumber !== 'string') {
      throw new Error('Invalid delivery order number');
    }
    if (input.productionOrderId !== undefined && !Number.isInteger(input.productionOrderId)) {
      throw new Error('Invalid production order');
    }

    if (input.type === 'OUT') {
      if (input.productionOrderId === undefined) {
        throw new Error('Production order is required for Stock OUT');
      }
      const currentStock =
        productRows.value.find((product) => product.id === input.productId)?.stock ?? 0;
      const stockWithoutExisting =
        existing && existing.productId === input.productId
          ? currentStock - (existing.type === 'IN' ? existing.quantity : -existing.quantity)
          : currentStock;
      if (input.quantity > stockWithoutExisting) throw new Error('Quantity exceeds current stock');
    }
  }

  function addTransaction(input: Omit<Transaction, 'id'>) {
    validateTransactionInput(input);
    transactions.value.unshift({
      ...input,
      doNumber: input.type === 'OUT' ? input.doNumber?.trim() || undefined : undefined,
      productionOrderId: input.productionOrderId,
      id: Date.now(),
    });
    persist();
    return Promise.resolve();
  }

  function updateTransaction(id: number, input: Omit<Transaction, 'id'>) {
    const index = transactions.value.findIndex((transaction) => transaction.id === id);
    if (index === -1) throw new Error('Transaction not found');
    validateTransactionInput(input, transactions.value[index]);
    transactions.value[index] = {
      ...input,
      doNumber: input.type === 'OUT' ? input.doNumber?.trim() || undefined : undefined,
      productionOrderId: input.productionOrderId,
      id,
    };
    persist();
    return Promise.resolve();
  }

  function resetInventoryData() {
    products.value = cloneProducts();
    transactions.value = cloneTransactions();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PRODUCTS_STORAGE_KEY);
      window.localStorage.removeItem(TRANSACTIONS_STORAGE_KEY);
    }
    persist();
  }

  function product(id: number) {
    return productRows.value.find((item) => item.id === id);
  }

  return {
    products,
    transactions,
    productRows,
    totalProducts,
    totalStock,
    availableProducts,
    outOfStockProducts,
    lowStockProducts,
    recentTransactions,
    addProduct,
    updateProduct,
    addTransaction,
    updateTransaction,
    resetInventoryData,
    product,
  };
});
