import type { RequestHandler } from 'express'
import { checkDatabaseConnection } from '../config/database'

export function healthController(): RequestHandler {
  return async (_req, res) => {
    try {
      await checkDatabaseConnection(res.locals.database)
      res.json({ success: true, data: { status: 'ok', database: 'connected' } })
    } catch {
      res.status(503).json({
        success: false,
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Database connection is unavailable' },
      })
    }
  }
}
