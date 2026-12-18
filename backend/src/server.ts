import http from 'node:http'
import { createApp } from './app'
import { createDatabasePool } from './config/database'
import { loadConfig } from './config/env'

export async function startServer() {
  const config = loadConfig()
  const database = createDatabasePool(config)
  await database.query('SELECT 1')
  const app = createApp({ config, database })
  const server = http.createServer(app)
  server.requestTimeout = 30_000
  server.headersTimeout = 35_000
  server.listen(config.port, '127.0.0.1', () =>
    console.log(`[arvico-backend] Server running on http://127.0.0.1:${config.port}`),
  )
  const shutdown = async (signal: string) => {
    console.log(`[arvico-backend] ${signal} received; shutting down`)
    server.close(async () => {
      await database.end()
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 15_000).unref()
  }
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))
  return server
}

if (require.main === module)
  void startServer().catch((error) => {
    console.error('[arvico-backend] Startup failed:', error)
    process.exitCode = 1
  })
