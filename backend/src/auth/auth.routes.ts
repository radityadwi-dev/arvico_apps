import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import type { DatabasePool } from '../config/database'
import {
  authenticateOwner,
  createSession,
  deleteSession,
  hashCsrf,
  replaceCsrfToken,
  sessionCookieName,
} from './auth.service'
import { readCookie, requireAuth, requireCsrf } from './auth.middleware'
import { credentialsSchema } from './auth.validation'

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
})
const csrfCookieName = 'arvico_csrf'

type CookieOptions = { httpOnly: boolean; secure: boolean; sameSite: 'lax'; path: string; maxAge: number }

function serializeCookie(name: string, value: string, options: CookieOptions, httpOnly = options.httpOnly) {
  return `${name}=${encodeURIComponent(value)}; Max-Age=${Math.floor(options.maxAge / 1000)}; Path=${options.path}; SameSite=${options.sameSite}${options.secure ? '; Secure' : ''}${httpOnly ? '; HttpOnly' : ''}`
}

export function authRoutes(database: DatabasePool, nodeEnv: 'development' | 'test' | 'production') {
  const router = Router()
  const isProduction = nodeEnv === 'production'
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  }
  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const credentials = credentialsSchema.parse(req.body)
      await authenticateOwner(database, credentials.email, credentials.password)
      const session = await createSession(database)
      res.setHeader('Set-Cookie', [
        serializeCookie(sessionCookieName(), session.token, cookieOptions),
        serializeCookie(csrfCookieName, session.csrf, cookieOptions, false),
      ])
      res.json({ success: true, data: { csrfToken: session.csrf } })
    } catch (error) {
      next(error)
    }
  })
  router.get('/me', requireAuth(database), (_req, res) => res.json({ success: true, data: { authenticated: true } }))
  router.get('/csrf', requireAuth(database), (req, res) => {
    const existing = readCookie(req, csrfCookieName)
    if (existing && hashCsrf(existing) === req.authSession?.csrfHash) {
      res.json({ success: true, data: { csrfToken: existing } })
      return
    }
    void replaceCsrfToken(database, req.authSession!.id)
      .then((csrf) => {
        res.setHeader('Set-Cookie', serializeCookie(csrfCookieName, csrf, cookieOptions, false))
        res.json({ success: true, data: { csrfToken: csrf } })
      })
      .catch(() => nextAuthError(res))
  })
  router.post('/logout', requireAuth(database), requireCsrf, async (req, res, next) => {
    try {
      await deleteSession(database, readCookie(req, sessionCookieName()))
      res.setHeader('Set-Cookie', [
        `${sessionCookieName()}=; Max-Age=0; Path=/; SameSite=Lax${isProduction ? '; Secure' : ''}; HttpOnly`,
        `${csrfCookieName}=; Max-Age=0; Path=/; SameSite=Lax${isProduction ? '; Secure' : ''}`,
      ])
      res.status(204).send()
    } catch (error) {
      next(error)
    }
  })
  return router
}

function nextAuthError(res: { status: (code: number) => { json: (body: unknown) => void } }) {
  res.status(500).json({
    success: false,
    error: { code: 'CSRF_TOKEN_UNAVAILABLE', message: 'A CSRF token is not available; login again' },
  })
}
