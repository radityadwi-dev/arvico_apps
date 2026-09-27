import fs from 'node:fs/promises'
import path from 'node:path'
import { products as seedProducts, transactions as seedTransactions } from '../../frontend/src/data/mockData'
import { createDatabasePool } from '../src/config/database'
import { databaseName, loadConfig, loadTestDatabaseUrl } from '../src/config/env'

type ProductInput = { id: number; sku: string; name: string; customer?: string; unit: string; initialStock: number }
type OrderInput = {
  id: number
  poNumber: string
  productId: number
  customer: string
  wireSteel: string
  pcsKg: number
  targetQuantity?: number
}
type TransactionInput = {
  id: number
  productId: number
  productionOrderId?: number
  type: 'IN' | 'OUT'
  quantity: number
  date: string
  doNumber?: string
  note?: string
}
type DataFile = { products?: ProductInput[]; productionOrders?: OrderInput[]; transactions?: TransactionInput[] }

async function loadData(): Promise<DataFile> {
  const file = process.env.DATA_MIGRATION_FILE
  if (!file) return { products: seedProducts, transactions: seedTransactions, productionOrders: [] }
  const parsed: unknown = JSON.parse(await fs.readFile(path.resolve(file), 'utf8'))
  if (!parsed || typeof parsed !== 'object') throw new Error('DATA_MIGRATION_FILE must contain a JSON object')
  return parsed as DataFile
}
async function main() {
  const data = await loadData()
  const testDatabase = process.argv.includes('--test')
  const testUrl = testDatabase ? loadTestDatabaseUrl() : undefined
  const config = loadConfig(testUrl ? { ...process.env, DATABASE_URL: testUrl } : process.env)
  console.log(`[migrate:data] target database: ${databaseName(config.databaseUrl)}`)
  const pool = createDatabasePool(config)
  const productIds = new Map<number, number>()
  const orderIds = new Map<number, number>()
  let customers = 0
  let products = 0
  let orders = 0
  let transactions = 0
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const customerId = async (name: string) => {
      const normalized = name.trim()
      if (!normalized) return null
      const existing = await client.query<{ id: string }>('SELECT id FROM customers WHERE lower(name) = lower($1)', [
        normalized,
      ])
      if (existing.rows[0]) return Number(existing.rows[0].id)
      const inserted = await client.query<{ id: string }>('INSERT INTO customers (name) VALUES ($1) RETURNING id', [
        normalized,
      ])
      customers += 1
      return Number(inserted.rows[0].id)
    }
    for (const item of data.products ?? []) {
      if (
        !item.sku?.trim() ||
        !item.name?.trim() ||
        !item.unit?.trim() ||
        !Number.isFinite(item.initialStock) ||
        item.initialStock < 0
      )
        throw new Error(`Invalid product ${item.sku ?? item.id}`)
      const customer = await customerId(item.customer ?? '')
      const result = await client.query<{ id: string }>(
        'INSERT INTO products (sku, name, customer_id, initial_stock, unit) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name, customer_id = EXCLUDED.customer_id, initial_stock = EXCLUDED.initial_stock, unit = EXCLUDED.unit, updated_at = now() RETURNING id',
        [item.sku.trim(), item.name.trim(), customer, item.initialStock, item.unit.trim()],
      )
      productIds.set(item.id, Number(result.rows[0].id))
      products += 1
    }
    for (const item of data.productionOrders ?? []) {
      const productId = productIds.get(item.productId)
      if (!productId) throw new Error(`Production order ${item.poNumber} references an unknown product`)
      const customer = await customerId(item.customer)
      if (!customer) throw new Error(`Production order ${item.poNumber} has no customer`)
      const result = await client.query<{ id: string }>(
        'INSERT INTO production_orders (po_number, customer_id, product_id, wire_steel, pcs_per_kg, target_quantity) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (po_number) DO UPDATE SET customer_id = EXCLUDED.customer_id, product_id = EXCLUDED.product_id, wire_steel = EXCLUDED.wire_steel, pcs_per_kg = EXCLUDED.pcs_per_kg, target_quantity = EXCLUDED.target_quantity, updated_at = now() RETURNING id',
        [item.poNumber.trim(), customer, productId, item.wireSteel.trim(), item.pcsKg, item.targetQuantity ?? 0],
      )
      orderIds.set(item.id, Number(result.rows[0].id))
      orders += 1
    }
    for (const item of data.transactions ?? []) {
      const productId = productIds.get(item.productId)
      if (!productId) throw new Error(`Transaction ${item.id} references an unknown product`)
      const orderId = item.productionOrderId === undefined ? null : orderIds.get(item.productionOrderId)
      if (item.productionOrderId !== undefined && !orderId)
        throw new Error(`Transaction ${item.id} references an unknown production order`)
      if (item.type === 'OUT' && !orderId) throw new Error(`Transaction ${item.id} requires a production order`)
      if (!Number.isFinite(item.quantity) || item.quantity <= 0)
        throw new Error(`Transaction ${item.id} has an invalid quantity`)
      const existing = await client.query<{ id: string }>(
        'SELECT id FROM transactions WHERE note = $1 AND product_id = $2 AND date = $3 AND type = $4 AND quantity = $5',
        [`[legacy:${item.id}]`, productId, item.date, item.type, item.quantity],
      )
      if (!existing.rows[0]) {
        await client.query(
          'INSERT INTO transactions (product_id, production_order_id, type, quantity, date, do_number, note) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [
            productId,
            orderId ?? null,
            item.type,
            item.quantity,
            item.date,
            item.doNumber?.trim() || null,
            `[legacy:${item.id}]`,
          ],
        )
        transactions += 1
      }
    }
    await client.query('COMMIT')
    console.log(
      JSON.stringify({
        customersCreated: customers,
        productsProcessed: products,
        productionOrdersProcessed: orders,
        transactionsInserted: transactions,
      }),
    )
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}
void main().catch((error) => {
  console.error('[migrate:data]', error)
  process.exitCode = 1
})
