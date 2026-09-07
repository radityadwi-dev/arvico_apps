import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { products as seedProducts, transactions as seedTransactions, type Product, type Transaction } from '@/data/mockData'

export const useInventoryStore = defineStore('inventory', () => {
  const products = ref<Product[]>([...seedProducts])
  const transactions = ref<Transaction[]>([...seedTransactions])
  const stockByProduct = computed(() => Object.fromEntries(products.value.map((product) => [product.id, product.initialStock + transactions.value.filter((t) => t.productId === product.id).reduce((stock, t) => stock + (t.type === 'IN' ? t.quantity : -t.quantity), 0)])))
  const productRows = computed(() => products.value.map((product) => ({ ...product, stock: stockByProduct.value[product.id] ?? 0 })))
  const totalStock = computed(() => productRows.value.reduce((sum, product) => sum + product.stock, 0))
  const lowStockProducts = computed(() => productRows.value.filter((product) => product.stock <= product.minStock))
  const availableProducts = computed(() => productRows.value.filter((product) => product.stock > 0))
  const outOfStockProducts = computed(() => productRows.value.filter((product) => product.stock === 0))
  function addTransaction(input: Omit<Transaction, 'id'>) { transactions.value.unshift({ ...input, id: Date.now() }) }
  function product(id: number) { return productRows.value.find((item) => item.id === id) }
  return { products, transactions, productRows, totalStock, availableProducts, outOfStockProducts, lowStockProducts, addTransaction, product }
})
