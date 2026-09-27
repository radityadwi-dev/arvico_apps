import type { Request } from 'express'
import { AppError } from '../middleware/errorHandler'
export function requiredId(request: Request) {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'INVALID_ID', 'ID must be a positive integer')
  return id
}
export function optionalPositiveInteger(value: unknown, name: string) {
  if (value === undefined) return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new AppError(400, 'INVALID_QUERY', `${name} must be a positive integer`)
  return parsed
}
