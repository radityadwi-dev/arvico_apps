import { createDatabasePool } from '../config/database'
import { loadConfig } from '../config/env'
import { bootstrapOwner } from './auth.service'
import { ownerEmailSchema } from './auth.validation'

function required(name: string) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required; provide it only for this one-time bootstrap command`)
  return value
}

async function main() {
  const email = ownerEmailSchema.parse(required('OWNER_EMAIL')).toLowerCase()
  const password = required('OWNER_PASSWORD')
  if (password.length < 12) throw new Error('OWNER_PASSWORD must be at least 12 characters')
  const config = loadConfig({ ...process.env, NODE_ENV: 'production' })
  const pool = createDatabasePool(config)
  try {
    await bootstrapOwner(pool, email, password)
    console.log('Owner account created. Remove OWNER_EMAIL and OWNER_PASSWORD from the shell environment.')
  } finally {
    await pool.end()
  }
}

void main().catch((error) => {
  console.error('[auth-bootstrap] Failed:', error instanceof Error ? error.message : 'unknown error')
  process.exitCode = 1
})
