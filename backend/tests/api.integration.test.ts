import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { test } from 'node:test'
import { Pool } from 'pg'
import { createApp } from '../src/app'
import { loadTestDatabaseUrl } from '../src/config/env'

const testUrl = process.env.TEST_DATABASE_URL
const schema = `arvico_api_test_${process.pid}`

async function migrate(pool: Pool) {
  const migrationDirectory = path.resolve(__dirname, '../migrations')
  for (const file of ['001_initial.sql', '002_customer_name_unique.sql', '003_product_spec.sql']) {
    const source = await fs.readFile(path.join(migrationDirectory, file), 'utf8')
    await pool.query(source.split('\n-- migrate:down\n')[0])
  }
}
function request(server: http.Server, method: string, requestPath: string, body?: unknown) {
  return new Promise<{
    status: number
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body: { success: boolean; data?: any; error?: { code: string }; meta?: { total: number } }
  }>((resolve, reject) => {
    const address = server.address() as { port: number }
    const content = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        port: address.port,
        method,
        path: requestPath,
        headers: content
          ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(content) }
          : undefined,
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(raw) }))
      },
    )
    req.on('error', reject)
    if (content) req.write(content)
    req.end()
  })
}

test('API CRUD and stock rules', { skip: !testUrl && 'TEST_DATABASE_URL is not configured' }, async () => {
  const validatedTestUrl = loadTestDatabaseUrl()
  const admin = new Pool({ connectionString: validatedTestUrl })
  await admin.query(`CREATE SCHEMA ${schema}`)
  const pool = new Pool({ connectionString: validatedTestUrl, options: `--search_path=${schema}` })
  await migrate(pool)
  const app = createApp({
    config: { nodeEnv: 'test', port: 0, databaseUrl: validatedTestUrl, corsOrigins: ['http://localhost:9000'] },
    database: pool,
  })
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  try {
    const customer = await request(server, 'POST', '/api/customers', { name: 'PT Arvico', code: 'ARV' })
    assert.equal(customer.status, 201)
    const product = await request(server, 'POST', '/api/products', {
      sku: 'PART-1',
      name: 'Model 1',
      spec: 'MODEL-SPEC-1',
      customerId: customer.body.data.id,
      initialStock: 10,
      unit: 'PCS',
    })
    assert.equal(product.status, 201)
    assert.equal(product.body.data.spec, 'MODEL-SPEC-1')
    const listedProducts = await request(server, 'GET', '/api/products')
    assert.equal(listedProducts.body.meta?.total, 1)
    assert.equal(listedProducts.body.data[0].currentStock, 10)
    const po = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-1',
      customerId: customer.body.data.id,
      productId: product.body.data.id,
      wireSteel: 'SWCH',
      pcsPerKg: 4,
      targetQuantity: 20,
    })
    assert.equal(po.status, 201)
    const filtered = await request(
      server,
      'GET',
      `/api/production-orders?customerId=${customer.body.data.id}&search=PART-1`,
    )
    assert.equal(filtered.body.meta?.total, 1)
    const stockIn = await request(server, 'POST', '/api/transactions', {
      productId: product.body.data.id,
      type: 'IN',
      quantity: 5,
      date: '2026-09-27',
      note: 'Received',
    })
    assert.equal(stockIn.status, 201)
    const stockOut = await request(server, 'POST', '/api/transactions', {
      productId: product.body.data.id,
      productionOrderId: po.body.data.id,
      type: 'OUT',
      quantity: 12,
      date: '2026-09-27',
      doNumber: 'DO-1',
    })
    assert.equal(stockOut.status, 201)
    assert.equal(stockOut.body.data.doNumber, 'DO-1')
    const updated = await request(server, 'PUT', `/api/transactions/${stockOut.body.data.id}`, {
      productId: product.body.data.id,
      productionOrderId: po.body.data.id,
      type: 'OUT',
      quantity: 8,
      date: '2026-09-27',
      doNumber: 'DO-1',
    })
    assert.equal(updated.status, 200)
    const insufficient = await request(server, 'POST', '/api/transactions', {
      productId: product.body.data.id,
      productionOrderId: po.body.data.id,
      type: 'OUT',
      quantity: 20,
      date: '2026-09-27',
    })
    assert.equal(insufficient.status, 409)
    assert.equal(insufficient.body.error?.code, 'INSUFFICIENT_STOCK')
    const mismatchProduct = await request(server, 'POST', '/api/products', {
      sku: 'PART-2',
      name: 'Model 2',
      initialStock: 1,
      unit: 'PCS',
    })
    const mismatch = await request(server, 'POST', '/api/transactions', {
      productId: mismatchProduct.body.data.id,
      productionOrderId: po.body.data.id,
      type: 'OUT',
      quantity: 1,
      date: '2026-09-27',
    })
    assert.equal(mismatch.status, 400)
    assert.equal(mismatch.body.error?.code, 'PRODUCTION_ORDER_PRODUCT_MISMATCH')
    const detail = await request(server, 'GET', `/api/products/${product.body.data.id}`)
    assert.equal(detail.body.data.currentStock, 7)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    await pool.end()
    await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    await admin.end()
  }
})
