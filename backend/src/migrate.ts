import fs from 'node:fs/promises'
import path from 'node:path'
import { createDatabasePool } from './config/database'
import { databaseName, loadConfig, loadTestDatabaseUrl } from './config/env'

const migrationsDirectory = path.resolve(__dirname, '../migrations')

async function run(direction: 'up' | 'down', testDatabase: boolean) {
  const testUrl = testDatabase ? loadTestDatabaseUrl() : undefined
  const config = loadConfig(testUrl ? { ...process.env, DATABASE_URL: testUrl } : process.env)
  console.log(`[migrations] target database: ${databaseName(config.databaseUrl)}`)
  const pool = createDatabasePool(config)
  try {
    await pool.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    )
    const files = (await fs.readdir(migrationsDirectory)).filter((file) => file.endsWith('.sql')).sort()
    const applied = new Set(
      (await pool.query<{ version: string }>('SELECT version FROM schema_migrations')).rows.map((row) => row.version),
    )
    const candidates =
      direction === 'up'
        ? files.filter((file) => !applied.has(file))
        : files
            .filter((file) => applied.has(file))
            .reverse()
            .slice(0, 1)
    for (const file of candidates) {
      const migration = await fs.readFile(path.join(migrationsDirectory, file), 'utf8')
      const [upSql, downSql] = migration.split('\n-- migrate:down\n')
      const sql = direction === 'up' ? upSql : downSql
      if (!sql) throw new Error(`Migration ${file} has no ${direction} section`)
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query(sql)
        if (direction === 'up') await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file])
        else await client.query('DELETE FROM schema_migrations WHERE version = $1', [file])
        await client.query('COMMIT')
        console.log(`${direction}: ${file}`)
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally {
        client.release()
      }
    }
  } finally {
    await pool.end()
  }
}

const direction = process.argv[2]
if (direction !== 'up' && direction !== 'down') throw new Error('Usage: npm run migration:up|migration:down')
const testDatabase = process.argv[3] === '--test'
void run(direction, testDatabase).catch((error) => {
  console.error(error)
  process.exitCode = 1
})
