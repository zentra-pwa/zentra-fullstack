import { z } from 'zod'
import { isBcryptPasswordLengthValid } from '../security/passwords'

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).refine(isBcryptPasswordLengthValid),
})

export const sessionIdSchema = z.string().uuid()

export type LoginInput = z.infer<typeof loginSchema>
