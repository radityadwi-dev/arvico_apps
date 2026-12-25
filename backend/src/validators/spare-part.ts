import { z } from 'zod'

const nonNegative = z.number().finite().nonnegative()
const positive = z.number().finite().positive()
const partId = z.coerce.number().int().positive()

export const sparePartSchema = z.object({
  name: z.string().trim().min(1).max(255),
  specification: z.string().trim().max(2000).default(''),
  unit: z.string().trim().min(1).max(50),
  minStock: nonNegative.default(0),
})

const movementBaseSchema = z.object({
  sparePartId: partId,
  quantity: positive,
  transactionDate: z.coerce.date(),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export const sparePartMovementSchema = movementBaseSchema.transform((value) => ({
  ...value,
  notes: value.notes?.trim() || null,
}))

export const sparePartAdjustmentSchema = movementBaseSchema
  .extend({
    direction: z.enum(['INCREASE', 'DECREASE']),
    notes: z.string().trim().min(1).max(2000),
  })
  .transform((value) => ({ ...value, notes: value.notes.trim() }))

export const sparePartReportQuerySchema = z.object({
  year: z.coerce.number().int().min(1).max(9998),
  specification: z.string().trim().max(2000).optional(),
  search: z.string().trim().max(100).optional(),
})

export const sparePartMovementListQuerySchema = z.object({
  sparePartId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  movementType: z.enum(['IN', 'OUT', 'ADJUSTMENT']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
}).superRefine((value, ctx) => {
  for (const field of ['from', 'to'] as const) {
    const date = value[field]
    if (!date) continue
    const [year, month, day] = date.split('-').map(Number)
    const parsed = new Date(Date.UTC(year, month - 1, day))
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day)
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `${field} must be a valid date` })
  }
  if (value.from && value.to && value.from > value.to)
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['to'], message: 'to must not be earlier than from' })
})
