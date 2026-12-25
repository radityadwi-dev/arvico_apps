import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { test } from 'node:test'
import { Pool } from 'pg'
import { createApp } from '../src/app'
import { bootstrapOwner } from '../src/auth/auth.service'
import { loadTestDatabaseUrl } from '../src/config/env'

const testUrl = process.env.TEST_DATABASE_URL
const schema = `arvico_spare_part_test_${process.pid}`

type Body = {
  success: boolean
  data?: unknown
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number }
  error?: { code: string; message?: string }
}
type SparePartReportRow = { sparePartId: number; february: number; totalUsage: number; totalOutTransactions: number }
type SparePartStock = { currentStock: number }
type SparePartMaster = { minStock: number }

async function migrate(pool: Pool) {
  const directory = path.resolve(__dirname, '../migrations')
  const files = (await fs.readdir(directory)).filter((file) => file.endsWith('.sql')).sort()
  for (const file of files) {
    const source = await fs.readFile(path.join(directory, file), 'utf8')
    await pool.query(source.split(/\r?\n-- migrate:down\r?\n/)[0])
  }
}

function request(server: http.Server, method: string, requestPath: string, body?: unknown, auth?: { cookie: string; csrf: string }) {
  return new Promise<{ status: number; body: Body; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    const address = server.address() as { port: number }
    const content = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        port: address.port,
        method,
        path: requestPath,
        headers: {
          ...(content ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(content) } : {}),
          ...(auth ? { cookie: auth.cookie, 'x-csrf-token': auth.csrf } : {}),
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => (raw += chunk))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: raw ? JSON.parse(raw) : {}, headers: res.headers }))
      },
    )
    req.on('error', reject)
    if (content) req.write(content)
    req.end()
  })
}

test('Spare Part inventory API, report, rollback, and concurrency', { skip: !testUrl && 'TEST_DATABASE_URL is not configured' }, async () => {
  const validatedUrl = loadTestDatabaseUrl()
  const admin = new Pool({ connectionString: validatedUrl })
  await admin.query(`CREATE SCHEMA ${schema}`)
  const pool = new Pool({ connectionString: validatedUrl, options: `--search_path=${schema}` })
  await migrate(pool)
  await bootstrapOwner(pool, 'spare-part-owner@example.com', 'test-password')
  const app = createApp({
    config: { nodeEnv: 'test', port: 0, databaseUrl: validatedUrl, corsOrigins: ['http://localhost:9000'] },
    database: pool,
  })
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))

  try {
    const unauthenticatedMovement = await request(server, 'POST', '/api/spare-parts/movements/in', {
      sparePartId: 1,
      quantity: 1,
      transactionDate: '2026-01-01',
      notes: 'Unauthenticated',
      createdBy: 9999,
    })
    assert.equal(unauthenticatedMovement.status, 401)

    const login = await request(server, 'POST', '/api/auth/login', {
      email: 'spare-part-owner@example.com',
      password: 'test-password',
    })
    assert.equal(login.status, 200)
    const auth = {
      cookie: login.headers['set-cookie']?.map((value) => value.split(';')[0]).join('; ') ?? '',
      csrf: (login.body.data as { csrfToken: string }).csrfToken,
    }

    const first = await request(
      server,
      'POST',
      '/api/spare-parts',
      { name: 'Bearing', specification: '6204-2RS', unit: 'PCS', minStock: 2 },
      auth,
    )
    assert.equal(first.status, 201)
    const partId = (first.body.data as { id: number }).id
    const duplicateName = await request(
      server,
      'POST',
      '/api/spare-parts',
      { name: 'Bearing', specification: '6205-2RS', unit: 'PCS', minStock: 1 },
      auth,
    )
    assert.equal(duplicateName.status, 201)

    const updated = await request(
      server,
      'PATCH',
      `/api/spare-parts/${partId}`,
      { name: 'Bearing', specification: '6204-2RS', unit: 'PCS', minStock: 3 },
      auth,
    )
    assert.equal(updated.status, 200)
    assert.equal((updated.body.data as SparePartMaster).minStock, 3)

    const stockIn = await request(
      server,
      'POST',
      '/api/spare-parts/movements/in',
      { sparePartId: partId, quantity: 10, transactionDate: '2026-01-05', notes: 'Receipt', createdBy: 9999 },
      auth,
    )
    assert.equal(stockIn.status, 201)
    assert.equal((stockIn.body.data as { createdBy: number }).createdBy, 1)

    const missingAdjustmentReason = await request(
      server,
      'POST',
      '/api/spare-parts/movements/adjustment',
      { sparePartId: partId, quantity: 1, direction: 'INCREASE', transactionDate: '2026-01-06', notes: '' },
      auth,
    )
    assert.equal(missingAdjustmentReason.status, 400)

    const adjustmentDown = await request(
      server,
      'POST',
      '/api/spare-parts/movements/adjustment',
      { sparePartId: partId, quantity: 2, direction: 'DECREASE', transactionDate: '2026-01-06', notes: 'Count correction' },
      auth,
    )
    assert.equal(adjustmentDown.status, 201)
    const adjustmentUp = await request(
      server,
      'POST',
      '/api/spare-parts/movements/adjustment',
      { sparePartId: partId, quantity: 1, direction: 'INCREASE', transactionDate: '2026-02-01', notes: 'Count correction' },
      auth,
    )
    assert.equal(adjustmentUp.status, 201)

    const stockOut = await request(
      server,
      'POST',
      '/api/spare-parts/movements/out',
      { sparePartId: partId, quantity: 3, transactionDate: '2026-02-10', notes: 'Used' },
      auth,
    )
    assert.equal(stockOut.status, 201)
    const stock = await request(server, 'GET', `/api/spare-parts/${partId}/stock`, undefined, auth)
    assert.equal((stock.body.data as SparePartStock).currentStock, 6)

    const insufficient = await request(
      server,
      'POST',
      '/api/spare-parts/movements/out',
      { sparePartId: partId, quantity: 7, transactionDate: '2026-02-11', notes: 'Too much' },
      auth,
    )
    assert.equal(insufficient.status, 409)
    const movementsAfterRollback = await request(server, 'GET', `/api/spare-parts/${partId}/movements`, undefined, auth)
    assert.equal(movementsAfterRollback.body.meta?.total, 4)
    assert.equal((movementsAfterRollback.body.data as { createdBy: number }[])[0]?.createdBy, 1)
    const filteredHistory = await request(
      server,
      'GET',
      '/api/spare-parts/movements?search=Bearing&movementType=OUT&page=1&limit=1',
      undefined,
      auth,
    )
    assert.equal(filteredHistory.status, 200)
    assert.equal(filteredHistory.body.meta?.page, 1)
    assert.equal(filteredHistory.body.meta?.limit, 1)
    assert.equal(filteredHistory.body.meta?.total, 1)
    assert.equal(filteredHistory.body.meta?.totalPages, 1)
    assert.equal((filteredHistory.body.data as { sparePartName: string }[])[0]?.sparePartName, 'Bearing')

    const report = await request(server, 'GET', '/api/spare-parts/reports/monthly?year=2026', undefined, auth)
    assert.equal(report.status, 200)
    const reportRow = (report.body.data as SparePartReportRow[]).find((row) => row.sparePartId === partId)
    assert.equal(reportRow?.february, 3)
    assert.equal(reportRow?.totalUsage, 3)
    assert.equal(reportRow?.totalOutTransactions, 1)
    const otherYear = await request(server, 'GET', '/api/spare-parts/reports/monthly?year=2025', undefined, auth)
    const otherYearRow = (otherYear.body.data as SparePartReportRow[]).find((row) => row.sparePartId === partId)
    assert.equal(otherYearRow?.totalUsage, 0)

    const concurrent = await Promise.all(
      [1, 2].map(() =>
        request(
          server,
          'POST',
          '/api/spare-parts/movements/out',
          { sparePartId: partId, quantity: 4, transactionDate: '2026-03-01', notes: 'Concurrent use' },
          auth,
        ),
      ),
    )
    assert.deepEqual(concurrent.map((result) => result.status).sort(), [201, 409])
    const finalStock = await request(server, 'GET', `/api/spare-parts/${partId}/stock`, undefined, auth)
    assert.equal((finalStock.body.data as SparePartStock).currentStock, 2)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    await pool.end()
    await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    await admin.end()
  }
})
