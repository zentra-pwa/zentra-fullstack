import { z } from 'zod'
import { emailSchema } from './email.schema'
import { isBcryptPasswordLengthValid } from '../security/passwords'

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).refine(isBcryptPasswordLengthValid),
  portal: z.enum(['empleado', 'backoffice']).default('empleado'),
})

export const sessionIdSchema = z.string().uuid()

export type LoginInput = z.infer<typeof loginSchema>
