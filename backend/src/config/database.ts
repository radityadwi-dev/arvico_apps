import { Pool, type PoolConfig } from 'pg'
import type { AppConfig } from './env'

export type DatabasePool = Pool

export function createDatabasePool(config: AppConfig, overrides: Partial<PoolConfig> = {}): Pool {
  return new Pool({ connectionString: config.databaseUrl, max: 10, idleTimeoutMillis: 30_000, ...overrides })
}

export async function checkDatabaseConnection(pool: DatabasePool): Promise<void> {
  await pool.query('SELECT 1')
}
