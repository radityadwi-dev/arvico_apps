import { z } from 'zod'

const nonNegative = z.number().finite().nonnegative()
const optionalId = z.coerce.number().int().positive().nullable().optional()
export const customerSchema = z.object({
  name: z.string().trim().min(1).max(255),
  code: z.string().trim().min(1).max(100).optional(),
})
export const productSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1).max(255),
  spec: z.string().trim().max(255).default(''),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().max(100).default(''),
  minStock: nonNegative.default(0),
  price: nonNegative.nullable().default(null),
  customerId: optionalId,
  initialStock: nonNegative,
  unit: z.string().trim().min(1).max(50),
})
export const productionOrderSchema = z
  .object({
    poNumber: z.string().trim().min(1).max(100),
    customerIds: z.array(z.coerce.number().int().positive()).min(1).max(100).optional(),
    customerId: z.coerce.number().int().positive().optional(),
    productId: z.coerce.number().int().positive(),
    wireSteel: z.string().trim().min(1),
    pcsPerKg: z.number().finite().positive(),
    targetQuantity: nonNegative.default(0),
    price: z.number().finite().nonnegative().nullable().optional().default(null),
    scheduleDelivery: z.coerce.date().nullable().optional().default(null),
  })
  .superRefine((value, ctx) => {
    if (!value.customerIds?.length && !value.customerId)
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['customerIds'], message: 'Customer is required' })
  })
  .transform((value) => ({
    ...value,
    customerIds: [...new Set(value.customerIds?.length ? value.customerIds : [value.customerId!])],
  }))
export const transactionSchema = z
  .object({
    productId: z.coerce.number().int().positive(),
    productionOrderId: z.coerce.number().int().positive().optional(),
    type: z.enum(['IN', 'OUT']),
    quantity: z.number().finite().positive(),
    date: z.coerce.date(),
    doNumber: z.string().trim().min(1).optional(),
    note: z.string().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'OUT' && !value.productionOrderId)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['productionOrderId'],
        message: 'Production order is required for Stock OUT',
      })
  })
