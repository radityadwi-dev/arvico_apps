import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { test } from 'node:test'
import { Pool } from 'pg'
import { createApp } from '../src/app'
import { loadTestDatabaseUrl } from '../src/config/env'
import { bootstrapOwner } from '../src/auth/auth.service'
import { AppError } from '../src/middleware/errorHandler'

const testUrl = process.env.TEST_DATABASE_URL
const schema = `arvico_api_test_${process.pid}`

async function migrate(pool: Pool) {
  const migrationDirectory = path.resolve(__dirname, '../migrations')
  for (const file of [
    '001_initial.sql',
    '002_customer_name_unique.sql',
    '003_product_spec.sql',
    '004_product_description.sql',
    '005_reset_customer_master.sql',
    '006_customer_code.sql',
    '007_production_order_pricing_schedule.sql',
    '008_allow_duplicate_production_order_po_numbers.sql',
    '009_production_order_customers.sql',
    '010_owner_auth_sessions.sql',
    '011_product_attributes.sql',
  ]) {
    const source = await fs.readFile(path.join(migrationDirectory, file), 'utf8')
    await pool.query(source.split('\n-- migrate:down\n')[0])
  }
}
let authCookie = ''
let authCsrf = ''
function request(server: http.Server, method: string, requestPath: string, body?: unknown, csrfOverride?: string) {
  return new Promise<{
    status: number
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body: { success: boolean; data?: any; error?: { code: string }; meta?: { total: number } }
    headers: http.IncomingHttpHeaders
  }>((resolve, reject) => {
    const address = server.address() as { port: number }
    const content = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        port: address.port,
        method,
        path: requestPath,
        headers: {
          ...(content ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(content) } : {}),
          ...(authCookie ? { cookie: authCookie } : {}),
          ...(authCsrf && method !== 'GET' ? { 'x-csrf-token': csrfOverride ?? authCsrf } : {}),
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () => {
          const parsedBody = raw ? JSON.parse(raw) : {}
          if (requestPath === '/api/auth/login' && res.statusCode === 200) {
            authCookie =
              res.headers['set-cookie']?.find((value) => value.startsWith('arvico_session='))?.split(';')[0] ?? ''
            authCsrf = parsedBody.data?.csrfToken ?? ''
          }
          resolve({ status: res.statusCode ?? 0, body: parsedBody, headers: res.headers })
        })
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
  await bootstrapOwner(pool, 'owner@example.com', 'test-password')
  await assert.rejects(
    () => bootstrapOwner(pool, 'second@example.com', 'another-password'),
    (error: unknown) => error instanceof AppError && error.code === 'OWNER_ALREADY_EXISTS',
  )
  const login = await request(server, 'POST', '/api/auth/login', {
    email: 'owner@example.com',
    password: 'test-password',
  })
  assert.equal(login.status, 200)
  authCookie = login.headers['set-cookie']?.find((value) => value.startsWith('arvico_session='))?.split(';')[0] ?? ''
  authCsrf = login.body.data.csrfToken
  try {
    const customer = await request(server, 'POST', '/api/customers', { name: 'PT Arvico', code: 'ARV' })
    assert.equal(customer.status, 201)
    const duplicateCustomer = await request(server, 'POST', '/api/customers', { name: 'pt arvico' })
    assert.equal(duplicateCustomer.status, 409)
    assert.equal(duplicateCustomer.body.error?.code, 'CUSTOMER_ALREADY_EXISTS')
    const newCustomer = await request(server, 'POST', '/api/customers', { name: 'PT Customer Baru' })
    assert.equal(newCustomer.status, 201)
    const thirdCustomer = await request(server, 'POST', '/api/customers', { name: 'PT Customer Ketiga' })
    assert.equal(thirdCustomer.status, 201)
    const mixedCaseDuplicate = await request(server, 'POST', '/api/customers', { name: 'Pt CuStOmEr BaRu' })
    assert.equal(mixedCaseDuplicate.status, 409)
    const product = await request(server, 'POST', '/api/products', {
      sku: 'PART-1',
      name: 'Model 1',
      spec: 'MODEL-SPEC-1',
      description: 'Test description',
      category: 'Test',
      minStock: 2,
      price: 12.5,
      customerId: customer.body.data.id,
      initialStock: 10,
      unit: 'PCS',
    })
    assert.equal(product.status, 201)
    assert.equal(product.body.data.spec, 'MODEL-SPEC-1')
    assert.equal(product.body.data.description, 'Test description')
    assert.equal(product.body.data.category, 'Test')
    assert.equal(product.body.data.minStock, 2)
    assert.equal(product.body.data.price, 12.5)
    assert.equal(product.body.data.customerId, customer.body.data.id)
    assert.equal('customer' in product.body.data, false)
    const reassigned = await request(server, 'PUT', `/api/products/${product.body.data.id}`, {
      sku: 'PART-1',
      name: 'Model 1',
      spec: 'MODEL-SPEC-1',
      description: 'Updated description',
      category: 'Updated',
      minStock: 3,
      price: 15,
      customerId: newCustomer.body.data.id,
      initialStock: 10,
      unit: 'PCS',
    })
    assert.equal(reassigned.status, 200)
    assert.equal(reassigned.body.data.customerId, newCustomer.body.data.id)
    assert.equal(reassigned.body.data.description, 'Updated description')
    assert.equal(reassigned.body.data.category, 'Updated')
    assert.equal('customer' in reassigned.body.data, false)
    const invalidCustomerProduct = await request(server, 'POST', '/api/products', {
      sku: 'INVALID-CUSTOMER',
      name: 'Invalid customer',
      customerId: 999999,
      initialStock: 0,
      unit: 'PCS',
    })
    assert.equal(invalidCustomerProduct.status, 400)
    const skuVariantA = await request(server, 'POST', '/api/products', {
      sku: '0560-003S-A00',
      name: 'Variant A',
      initialStock: 0,
      unit: 'PCS',
    })
    const skuVariantB = await request(server, 'POST', '/api/products', {
      sku: '0560S-003-A00',
      name: 'Variant B',
      initialStock: 0,
      unit: 'PCS',
    })
    assert.equal(skuVariantA.status, 201)
    assert.equal(skuVariantB.status, 201)
    assert.equal(skuVariantA.body.data.price, null)
    const duplicateSku = await request(server, 'POST', '/api/products', {
      sku: 'PART-1',
      name: 'Duplicate',
      initialStock: 0,
      unit: 'PCS',
    })
    assert.equal(duplicateSku.status, 409)
    assert.equal(duplicateSku.body.error?.code, 'PRODUCT_SKU_ALREADY_EXISTS')
    const listedProducts = await request(server, 'GET', '/api/products')
    assert.equal(listedProducts.body.meta?.total, 3)
    assert.equal(
      listedProducts.body.data.find((item: { id: number }) => item.id === product.body.data.id).currentStock,
      10,
    )
    const po = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-1',
      customerId: customer.body.data.id,
      productId: product.body.data.id,
      wireSteel: 'SWCH',
      pcsPerKg: 4,
      targetQuantity: 20,
      price: 2.5,
      scheduleDelivery: '2026-10-05',
    })
    assert.equal(po.status, 201)
    assert.equal(po.body.data.price, 2.5)
    assert.equal(po.body.data.scheduleDelivery, '2026-10-05')
    assert.equal(po.body.data.totalDelivered, 0)
    assert.equal(po.body.data.remainingQuantity, 20)
    assert.equal(po.body.data.amount, 50)
    const updatedPo = await request(server, 'PUT', `/api/production-orders/${po.body.data.id}`, {
      poNumber: 'PO-1',
      customerId: customer.body.data.id,
      productId: product.body.data.id,
      wireSteel: 'SWRCH',
      pcsPerKg: 120,
      targetQuantity: 20,
      price: 500,
      scheduleDelivery: '2026-10-10',
    })
    assert.equal(updatedPo.status, 200)
    assert.equal(updatedPo.body.data.price, 500)
    assert.equal(updatedPo.body.data.scheduleDelivery, '2026-10-10')
    assert.equal(updatedPo.body.data.amount, 10000)
    const multiCustomerPo = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-MULTI',
      customerIds: [customer.body.data.id, newCustomer.body.data.id, thirdCustomer.body.data.id],
      productId: product.body.data.id,
      wireSteel: 'SWRCH',
      pcsPerKg: 120,
      targetQuantity: 25,
      price: null,
      scheduleDelivery: null,
    })
    assert.equal(multiCustomerPo.status, 201)
    assert.deepEqual(multiCustomerPo.body.data.customerIds, [
      customer.body.data.id,
      newCustomer.body.data.id,
      thirdCustomer.body.data.id,
    ])
    const removedCustomerPo = await request(server, 'PUT', `/api/production-orders/${multiCustomerPo.body.data.id}`, {
      poNumber: 'PO-MULTI',
      customerIds: [customer.body.data.id, thirdCustomer.body.data.id],
      productId: product.body.data.id,
      wireSteel: 'SWRCH',
      pcsPerKg: 120,
      targetQuantity: 25,
      price: null,
      scheduleDelivery: null,
    })
    assert.equal(removedCustomerPo.status, 200)
    assert.deepEqual(removedCustomerPo.body.data.customerIds, [customer.body.data.id, thirdCustomer.body.data.id])
    for (const [poNumber, customerId] of [
      ['PO-002', customer.body.data.id],
      ['PO-101', newCustomer.body.data.id],
      ['PO-201', thirdCustomer.body.data.id],
    ] as const) {
      const separateCustomerPo = await request(server, 'POST', '/api/production-orders', {
        poNumber,
        customerId,
        productId: product.body.data.id,
        wireSteel: 'SWRCH',
        pcsPerKg: 120,
        targetQuantity: 10,
        price: null,
        scheduleDelivery: null,
      })
      assert.equal(separateCustomerPo.status, 201)
    }
    const secondPart = await request(server, 'POST', '/api/products', {
      sku: 'PART-2',
      name: 'Model 2',
      initialStock: 0,
      unit: 'PCS',
    })
    const thirdPart = await request(server, 'POST', '/api/products', {
      sku: 'PART-3',
      name: 'Model 3',
      initialStock: 0,
      unit: 'PCS',
    })
    assert.equal(secondPart.status, 201)
    assert.equal(thirdPart.status, 201)
    const samePoSecondPart = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-1',
      customerId: customer.body.data.id,
      productId: secondPart.body.data.id,
      wireSteel: 'SWCH',
      pcsPerKg: 4,
      targetQuantity: 30,
      price: null,
      scheduleDelivery: null,
    })
    const samePoThirdPart = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-1',
      customerId: customer.body.data.id,
      productId: thirdPart.body.data.id,
      wireSteel: 'SWCH',
      pcsPerKg: 4,
      targetQuantity: 40,
      price: null,
      scheduleDelivery: null,
    })
    assert.equal(samePoSecondPart.status, 201)
    assert.equal(samePoThirdPart.status, 201)
    assert.notEqual(samePoSecondPart.body.data.id, samePoThirdPart.body.data.id)
    const samePoOrders = await request(server, 'GET', '/api/production-orders?search=PO-1')
    assert.equal(samePoOrders.status, 200)
    assert.equal(samePoOrders.body.meta?.total, 3)
    assert.deepEqual(
      samePoOrders.body.data.map((item: { productId: number; targetQuantity: number }) => [
        item.productId,
        item.targetQuantity,
      ]),
      [
        [thirdPart.body.data.id, 40],
        [secondPart.body.data.id, 30],
        [product.body.data.id, 20],
      ],
    )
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
    const poAfterDelivery = await request(server, 'GET', `/api/production-orders/${po.body.data.id}`)
    assert.equal(poAfterDelivery.body.data.totalDelivered, 12)
    assert.equal(poAfterDelivery.body.data.remainingQuantity, 8)
    assert.deepEqual(poAfterDelivery.body.data.doNumbers, ['DO-1'])
    const initialStockChange = await request(server, 'PUT', `/api/products/${product.body.data.id}`, {
      sku: 'PART-1',
      name: 'Model 1',
      spec: 'MODEL-SPEC-1',
      description: 'Updated description',
      category: 'Updated',
      minStock: 3,
      price: 15,
      customerId: newCustomer.body.data.id,
      initialStock: 11,
      unit: 'PCS',
    })
    assert.equal(initialStockChange.status, 409)
    assert.equal(initialStockChange.body.error?.code, 'INITIAL_STOCK_LOCKED')
    const updated = await request(server, 'PUT', `/api/transactions/${stockOut.body.data.id}`, {
      productId: product.body.data.id,
      productionOrderId: po.body.data.id,
      type: 'OUT',
      quantity: 8,
      date: '2026-09-27',
      doNumber: 'DO-1',
    })
    assert.equal(updated.status, 200)
    const blockedProductionOrderDelete = await request(server, 'DELETE', `/api/production-orders/${po.body.data.id}`)
    assert.equal(blockedProductionOrderDelete.status, 409)
    assert.equal(blockedProductionOrderDelete.body.error?.code, 'PRODUCTION_ORDER_HAS_TRANSACTIONS')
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
      sku: 'PART-MISMATCH',
      name: 'Mismatch model',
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
    const blockedDelete = await request(server, 'DELETE', `/api/products/${product.body.data.id}`)
    assert.equal(blockedDelete.status, 409)
    assert.equal(blockedDelete.body.error?.code, 'PRODUCT_HAS_DEPENDENCIES')
    const boundaryTransactions: Array<{ id: number; createdAt: string }> = []
    for (const [date, createdAt, doNumber, note] of [
      ['2026-10-04T17:00:00.000Z', '2026-10-07T12:00:00.000Z', 'WIB-DO-START', 'Boundary start'],
      ['2026-10-05T17:00:00.000Z', '2026-10-07T12:01:00.000Z', 'WIB-DO-NEXT', 'Next day in WIB'],
      ['2026-10-05T16:59:59.999Z', '2026-10-05T12:00:00.000Z', 'WIB-DO-END', 'Boundary end'],
      ['2026-10-05T17:00:00.000Z', '2026-10-05T12:01:00.000Z', 'WIB-DO-NEXT-CREATED', 'Next day created earlier'],
      ['2026-10-06T00:00:00.000Z', '2026-10-05T12:02:00.000Z', 'UTC-DO-NEXT-DAY', 'UTC next day'],
    ] as const) {
      const boundaryTransaction = await request(server, 'POST', '/api/transactions', {
        productId: product.body.data.id,
        type: 'IN',
        quantity: 1,
        date,
        doNumber,
        note,
      })
      assert.equal(boundaryTransaction.status, 201)
      boundaryTransactions.push({ id: boundaryTransaction.body.data.id, createdAt })
    }
    for (const transaction of boundaryTransactions) {
      await pool.query('UPDATE transactions SET created_at = $1, updated_at = $1 WHERE id = $2', [
        transaction.createdAt,
        transaction.id,
      ])
    }
    const dateFiltered = await request(server, 'GET', '/api/transactions?date=2026-10-05&page=1&limit=1')
    assert.equal(dateFiltered.status, 200)
    assert.equal(dateFiltered.body.meta?.total, 2)
    assert.equal(dateFiltered.body.data.length, 1)
    const dateFilteredSecondPage = await request(server, 'GET', '/api/transactions?date=2026-10-05&page=2&limit=1')
    assert.equal(dateFilteredSecondPage.body.meta?.total, 2)
    assert.equal(dateFilteredSecondPage.body.data.length, 1)
    const utcNextDayFiltered = await request(
      server,
      'GET',
      '/api/transactions?date=2026-10-05&search=UTC-DO-NEXT-DAY&limit=10&page=1',
    )
    assert.equal(utcNextDayFiltered.body.meta?.total, 0)
    const doSearch = await request(server, 'GET', '/api/transactions?search=WIB-DO-END')
    assert.equal(doSearch.body.meta?.total, 1)
    const productSearch = await request(server, 'GET', '/api/transactions?search=Model%201')
    assert.equal(productSearch.body.meta?.total, 7)
    const skuSearch = await request(server, 'GET', '/api/transactions?search=PART-1')
    assert.equal(skuSearch.body.meta?.total, 7)
    const noResultSearch = await request(server, 'GET', '/api/transactions?search=NO-SUCH-TRANSACTION')
    assert.equal(noResultSearch.body.meta?.total, 0)
    assert.deepEqual(noResultSearch.body.data, [])
    const noteSearch = await request(server, 'GET', '/api/transactions?search=Boundary%20start')
    assert.equal(noteSearch.body.meta?.total, 1)
    const combinedFilter = await request(
      server,
      'GET',
      '/api/transactions?date=2026-10-05&search=WIB-DO-END&limit=10&page=1',
    )
    assert.equal(combinedFilter.body.meta?.total, 1)
    const deletable = await request(server, 'POST', '/api/products', {
      sku: 'DELETE-ME',
      name: 'Delete me',
      initialStock: 0,
      unit: 'PCS',
    })
    const testMovement = await request(server, 'POST', '/api/transactions', {
      productId: deletable.body.data.id,
      type: 'IN',
      quantity: 2,
      date: '2026-09-27',
      note: 'Test movement',
    })
    assert.equal(testMovement.status, 201)
    const deletedMovement = await request(server, 'DELETE', `/api/transactions/${testMovement.body.data.id}`)
    assert.equal(deletedMovement.status, 204)
    const missingMovement = await request(server, 'DELETE', `/api/transactions/${testMovement.body.data.id}`)
    assert.equal(missingMovement.status, 404)
    const deleted = await request(server, 'DELETE', `/api/products/${deletable.body.data.id}`)
    assert.equal(deleted.status, 204)

    const deletablePo = await request(server, 'POST', '/api/production-orders', {
      poNumber: 'PO-DELETE-ME',
      customerId: customer.body.data.id,
      productId: product.body.data.id,
      wireSteel: 'SWCH',
      pcsPerKg: 4,
      targetQuantity: 5,
      price: null,
      scheduleDelivery: null,
    })
    assert.equal(deletablePo.status, 201)
    const deletedPo = await request(server, 'DELETE', `/api/production-orders/${deletablePo.body.data.id}`)
    assert.equal(deletedPo.status, 204)
    const missingPo = await request(server, 'GET', `/api/production-orders/${deletablePo.body.data.id}`)
    assert.equal(missingPo.status, 404)

    const invalidCsrf = await request(server, 'POST', '/api/customers', { name: 'CSRF should fail' }, 'invalid-token')
    assert.equal(invalidCsrf.status, 403)
    const invalidLogin = await request(server, 'POST', '/api/auth/login', {
      email: 'owner@example.com',
      password: 'wrong-password',
    })
    assert.equal(invalidLogin.status, 401)

    await pool.query("UPDATE auth_sessions SET last_seen_at = now() - interval '31 minutes'")
    const idleExpired = await request(server, 'GET', '/api/customers')
    assert.equal(idleExpired.status, 401)

    const relogin = await request(server, 'POST', '/api/auth/login', {
      email: 'owner@example.com',
      password: 'test-password',
    })
    assert.equal(relogin.status, 200)
    await pool.query("UPDATE auth_sessions SET expires_at = now() - interval '1 minute'")
    const absoluteExpired = await request(server, 'GET', '/api/customers')
    assert.equal(absoluteExpired.status, 401)
    const loginAttempts = []
    for (let attempt = 0; attempt < 11; attempt += 1) {
      loginAttempts.push(
        await request(server, 'POST', '/api/auth/login', {
          email: 'owner@example.com',
          password: `wrong-password-${attempt}`,
        }),
      )
    }
    assert.equal(loginAttempts.at(-1)?.status, 429)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    await pool.end()
    await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    await admin.end()
  }
})
