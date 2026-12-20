import { z } from 'zod'
import { emailSchema } from './email.schema'
import { isNewPasswordValid } from '../security/password-policy'
import { isBcryptPasswordLengthValid } from '../security/passwords'

const accountTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
const newPasswordSchema = z.string().refine(isNewPasswordValid)

export const invitationParamsSchema = z.object({
  employeeId: z.coerce.number().int().positive(),
})

export const activateAccountSchema = z.object({
  token: accountTokenSchema,
  password: newPasswordSchema,
})

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
})

export const verifyResetCodeSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).refine(isBcryptPasswordLengthValid),
  newPassword: newPasswordSchema,
})

export const resetPasswordSchema = z.object({
  token: accountTokenSchema,
  password: newPasswordSchema,
})
