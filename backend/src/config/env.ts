import 'dotenv/config'

export type NodeEnvironment = 'development' | 'test' | 'production'

export interface AppConfig {
  nodeEnv: NodeEnvironment
  port: number
  databaseUrl: string
  corsOrigins: string[]
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

export function loadTestDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const databaseUrl = env.TEST_DATABASE_URL?.trim()
  if (!databaseUrl) throw new ConfigurationError('TEST_DATABASE_URL is required for test database operations')
  let parsed: URL
  try {
    parsed = new URL(databaseUrl)
  } catch {
    throw new ConfigurationError('TEST_DATABASE_URL must be a valid PostgreSQL connection URL')
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new ConfigurationError('TEST_DATABASE_URL must use the postgres or postgresql protocol')
  }
  if (decodeURIComponent(parsed.pathname).replace(/^\//, '') !== 'arvico_test') {
    throw new ConfigurationError('TEST_DATABASE_URL must target the arvico_test database')
  }
  return databaseUrl
}

export function databaseName(databaseUrl: string): string {
  return decodeURIComponent(new URL(databaseUrl).pathname).replace(/^\//, '')
}

function parsePort(value: string | undefined): number {
  if (value === undefined || value.trim() === '') return 3001
  if (!/^\d+$/.test(value.trim())) throw new ConfigurationError('PORT must be a valid integer')
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError('PORT must be between 1 and 65535')
  }
  return port
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV ?? 'development'
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new ConfigurationError('NODE_ENV must be development, test, or production')
  }
  const databaseUrl = env.DATABASE_URL?.trim()
  if (!databaseUrl) throw new ConfigurationError('DATABASE_URL is required')

  const origins = (env.CORS_ORIGIN ?? 'http://localhost:9000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  if (origins.length === 0) throw new ConfigurationError('CORS_ORIGIN must contain at least one origin')
  if (nodeEnv === 'production' && origins.includes('*')) {
    throw new ConfigurationError('CORS_ORIGIN cannot use wildcard in production')
  }
  if (nodeEnv === 'production' && origins.some((origin) => !origin.startsWith('https://'))) {
    throw new ConfigurationError('CORS_ORIGIN must use HTTPS origins in production')
  }

  return { nodeEnv: nodeEnv as NodeEnvironment, port: parsePort(env.PORT), databaseUrl, corsOrigins: origins }
}
