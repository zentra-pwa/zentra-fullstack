import type { RequestHandler } from 'express'
import type { AccountService } from '../auth/account.types'
import { EmailDeliveryError } from '../email/resend-email'
import {
  activateAccountSchema,
  changePasswordSchema,
  invitationParamsSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  verifyResetCodeSchema,
} from '../schemas/account.schemas'

const RESET_REQUEST_ACCEPTED = {
  message: 'Si la cuenta existe, recibirás instrucciones para restablecer la contraseña.',
}

export function createAccountController(service: AccountService): {
  invite: RequestHandler
  activate: RequestHandler
  requestPasswordReset: RequestHandler
  verifyResetCode: RequestHandler
  resetPassword: RequestHandler
  changePassword: RequestHandler
} {
  return {
    invite: async (req, res) => {
      const { employeeId } = invitationParamsSchema.parse(req.params)
      await service.inviteEmployee(employeeId)
      res.status(202).json({ message: 'Invitación enviada.' })
    },

    activate: async (req, res) => {
      const input = activateAccountSchema.parse(req.body)
      await service.activateAccount(input.token, input.password)
      res.status(204).end()
    },

    requestPasswordReset: async (req, res) => {
      const input = requestPasswordResetSchema.parse(req.body)

      // Se responde antes de consultar y enviar: así el tiempo no revela si la cuenta existe.
      // shortcut: si el proceso se reinicia en ese instante el correo se pierde; el usuario lo vuelve a pedir.
      res.status(202).json(RESET_REQUEST_ACCEPTED)

      void service.requestPasswordReset(input.email).catch((error: unknown) => {
        if (error instanceof EmailDeliveryError) {
          console.error('Password reset email delivery failed.', { providerStatus: error.statusCode })
          return
        }
        console.error('Password reset request failed:', error instanceof Error ? error.name : 'UnknownError')
      })
    },

    verifyResetCode: async (req, res) => {
      const input = verifyResetCodeSchema.parse(req.body)
      const token = await service.verifyResetCode(input.email, input.code)
      res.set('Cache-Control', 'no-store').json({ token })
    },

    resetPassword: async (req, res) => {
      const input = resetPasswordSchema.parse(req.body)
      await service.resetPassword(input.token, input.password)
      res.status(204).end()
    },

    changePassword: async (req, res) => {
      const input = changePasswordSchema.parse(req.body)
      const { employeeId, sessionId } = res.locals.authenticatedUser
      await service.changePassword(employeeId, sessionId, input.currentPassword, input.newPassword)
      res.status(204).end()
    },
  }
}
