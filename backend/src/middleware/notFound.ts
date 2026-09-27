import type { RequestHandler } from 'express'
import { AppError } from './errorHandler'

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found`))
}
