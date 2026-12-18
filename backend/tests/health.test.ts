import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../src/app'
import { loadConfig, loadTestDatabaseUrl, ConfigurationError } from '../src/config/env'
import type { DatabasePool } from '../src/config/database'
import http from 'node:http'

const config = {
  nodeEnv: 'test' as const,
  port: 3001,
  databaseUrl: 'postgresql://test',
  corsOrigins: ['http://localhost:9000', 'http://localhost:9001'],
}
const database: DatabasePool = {
  query: async () => ({ rows: [] }),
  end: async () => undefined,
  connect: async () => {
    throw new Error('unused')
  },
} as unknown as DatabasePool

function request(path: string, origin = 'http://localhost:9000') {
  const server = http.createServer(createApp({ config, database }))
  return new Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    server.listen(0, () => {
      const address = server.address() as { port: number }
      const req = http.request({ port: address.port, path, headers: { Origin: origin } }, (res) => {
        let body = ''
        res.on('data', (chunk) => {
          body += chunk
        })
        res.on('end', () => {
          server.close()
          resolve({ status: res.statusCode ?? 0, body, headers: res.headers })
        })
      })
      req.on('error', reject)
      req.end()
    })
  })
}

test('health reports database connectivity', async () => {
  const response = await request('/health')
  assert.equal(response.status, 200)
  assert.deepEqual(JSON.parse(response.body).data.database, 'connected')
})
test('business API rejects unauthenticated requests', async () => {
  const response = await request('/api/customers')
  assert.equal(response.status, 401)
  assert.equal(JSON.parse(response.body).error.code, 'UNAUTHENTICATED')
})
test('404 uses the standard error response', async () => {
  const response = await request('/missing')
  assert.equal(response.status, 404)
  assert.equal(JSON.parse(response.body).error.code, 'NOT_FOUND')
})
test('CORS allows configured origins only', async () => {
  const allowed = await request('/health')
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:9000')
  const denied = await request('/health', 'http://evil.example')
  assert.equal(denied.headers['access-control-allow-origin'], undefined)
})
test('invalid PORT fails configuration clearly', () => {
  assert.throws(
    () =>
      loadConfig({
        NODE_ENV: 'test',
        PORT: 'abc',
        DATABASE_URL: 'postgresql://test',
        CORS_ORIGIN: 'http://localhost:9000',
      }),
    ConfigurationError,
  )
})
test('test database configuration rejects a non-test database', () => {
  assert.throws(
    () => loadTestDatabaseUrl({ TEST_DATABASE_URL: 'postgresql://user:secret@127.0.0.1:5433/arvico' }),
    ConfigurationError,
  )
})
