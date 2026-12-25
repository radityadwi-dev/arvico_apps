import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { Pool } from 'pg'
import { AppError } from '../middleware/errorHandler'
import type { AuthenticatedSession } from './auth.types'

const SESSION_COOKIE = 'arvico_session'
const SESSION_DAYS = 7
const BCRYPT_ROUNDS = 12

export function sessionCookieName() {
  return SESSION_COOKIE
}

export function newSecret() {
  return crypto.randomBytes(32).toString('base64url')
}

function hashSecret(secret: string) {
  return crypto.createHash('sha256').update(secret).digest('hex')
}

function expiry() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
}

export async function authenticateOwner(pool: Pool, email: string, password: string) {
  const result = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM owner_account WHERE lower(email) = lower($1)',
    [email],
  )
  const hash = result.rows[0]?.password_hash
  if (!hash || !(await bcrypt.compare(password, hash)))
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
}

export async function createSession(pool: Pool) {
  await pool.query('DELETE FROM auth_sessions WHERE expires_at <= now()')
  const token = newSecret()
  const csrf = newSecret()
  const expiresAt = expiry()
  await pool.query('INSERT INTO auth_sessions (token_hash, csrf_hash, expires_at) VALUES ($1, $2, $3)', [
    hashSecret(token),
    hashSecret(csrf),
    expiresAt,
  ])
  return { token, csrf, expiresAt }
}

export async function getSession(pool: Pool, token: string | undefined): Promise<AuthenticatedSession | null> {
  if (!token) return null
  const result = await pool.query<{ id: string; owner_id: string; csrf_hash: string; expires_at: Date; last_seen_at: Date }>(
    `SELECT s.id, owner.id AS owner_id, s.csrf_hash, s.expires_at, s.last_seen_at
     FROM auth_sessions s
     JOIN owner_account owner ON owner.id = 1
     WHERE s.token_hash = $1
       AND s.expires_at > now()
       AND s.last_seen_at > now() - interval '30 minutes'`,
    [hashSecret(token)],
  )
  const row = result.rows[0]
  if (!row) return null
  if (Date.now() - row.last_seen_at.getTime() >= 5 * 60 * 1000) {
    await pool.query(
      "UPDATE auth_sessions SET last_seen_at = now() WHERE id = $1 AND last_seen_at < now() - interval '5 minutes'",
      [row.id],
    )
  }
  return { id: row.id, ownerId: Number(row.owner_id), csrfHash: row.csrf_hash, expiresAt: row.expires_at }
}

export async function deleteSession(pool: Pool, token: string | undefined) {
  if (token) await pool.query('DELETE FROM auth_sessions WHERE token_hash = $1', [hashSecret(token)])
}

export async function replaceCsrfToken(pool: Pool, sessionId: string) {
  const csrf = newSecret()
  await pool.query('UPDATE auth_sessions SET csrf_hash = $1 WHERE id = $2', [hashSecret(csrf), sessionId])
  return csrf
}

export async function bootstrapOwner(pool: Pool, email: string, password: string) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const existing = await client.query('SELECT id FROM owner_account WHERE id = 1 FOR UPDATE')
    if (existing.rowCount) throw new AppError(409, 'OWNER_ALREADY_EXISTS', 'The owner account already exists')
    await client.query('INSERT INTO owner_account (id, email, password_hash) VALUES (1, $1, $2)', [email, passwordHash])
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function hashCsrf(secret: string) {
  return hashSecret(secret)
}
