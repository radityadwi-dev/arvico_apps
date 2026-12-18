import type { RequestHandler } from 'express'
import type { DatabasePool } from '../config/database'
import { AppError } from '../middleware/errorHandler'
import { getSession, hashCsrf, sessionCookieName } from './auth.service'

function cookieValue(header: string | undefined, name: string) {
  return header
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

export function requireAuth(database: DatabasePool): RequestHandler {
  return async (req, _res, next) => {
    try {
      const session = await getSession(database, cookieValue(req.headers.cookie, sessionCookieName()))
      if (!session) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required')
      req.authSession = session
      next()
    } catch (error) {
      next(error)
    }
  }
}

export const requireCsrf: RequestHandler = (req, _res, next) => {
  const supplied = req.get('x-csrf-token')
  if (!supplied || !req.authSession || hashCsrf(supplied) !== req.authSession.csrfHash) {
    next(new AppError(403, 'CSRF_INVALID', 'CSRF token is invalid'))
    return
  }
  next()
}

export const requireCsrfForMutation: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next()
    return
  }
  requireCsrf(req, _res, next)
}

export function readCookie(req: { headers: { cookie?: string } }, name: string) {
  return cookieValue(req.headers.cookie, name)
}
