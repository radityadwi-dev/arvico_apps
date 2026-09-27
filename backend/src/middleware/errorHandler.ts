import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { ConfigurationError } from '../config/env'
import type { ErrorResponse } from '../types/api'

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  void _next
  if (error instanceof ZodError) {
    const response: ErrorResponse = {
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details: error.flatten() },
    }
    res.status(400).json(response)
    return
  }
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    })
    return
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res
      .status(400)
      .json({ success: false, error: { code: 'INVALID_JSON', message: 'Request body contains invalid JSON' } })
    return
  }
  if (error instanceof ConfigurationError) {
    res.status(500).json({ success: false, error: { code: 'CONFIGURATION_ERROR', message: error.message } })
    return
  }
  console.error(`[${req.method} ${req.originalUrl}]`, error)
  res
    .status(500)
    .json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' } })
}
