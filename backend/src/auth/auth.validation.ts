import { z } from 'zod'

export const ownerEmailSchema = z.string().trim().email().max(320)
export const credentialsSchema = z.object({
  email: ownerEmailSchema,
  password: z.string().min(1).max(200),
})
