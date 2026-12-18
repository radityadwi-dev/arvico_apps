import { Pool, type PoolConfig } from 'pg'
import type { AppConfig } from './env'

export type DatabasePool = Pool

export function createDatabasePool(config: AppConfig, overrides: Partial<PoolConfig> = {}): Pool {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ...overrides,
  })
  pool.on('error', (error) => console.error('[arvico-db] Unexpected idle client error:', error.message))
  return pool
}

export async function checkDatabaseConnection(pool: DatabasePool): Promise<void> {
  await pool.query('SELECT 1')
}
