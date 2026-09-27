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
  server.listen(config.port, () => console.log(`[arvico-backend] Server running on http://localhost:${config.port}`))
  const shutdown = async (signal: string) => {
    console.log(`[arvico-backend] ${signal} received; shutting down`)
    await database.end()
    server.close(() => process.exit(0))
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
