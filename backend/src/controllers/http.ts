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

export function optionalIsoDate(value: unknown, name: string) {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new AppError(400, 'INVALID_QUERY', `${name} must use YYYY-MM-DD format`)
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day)
    throw new AppError(400, 'INVALID_QUERY', `${name} must be a valid date`)
  return value
}
