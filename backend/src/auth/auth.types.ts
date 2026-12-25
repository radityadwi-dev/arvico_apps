import type { RequestHandler } from 'express'

export interface AuthenticatedSession {
  id: string
  ownerId: number
  csrfHash: string
  expiresAt: Date
}

declare global {
  // Express request augmentation requires a declaration namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authSession?: AuthenticatedSession
    }
  }
}

export type AuthMiddleware = RequestHandler
