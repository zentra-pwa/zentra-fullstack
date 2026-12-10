import type { RequestHandler } from 'express'
import type { AccountService } from '../auth/account.types'
import { EmailDeliveryError } from '../email/resend-email'
import {
  activateAccountSchema,
  invitationParamsSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '../schemas/account.schemas'

const RESET_REQUEST_ACCEPTED = {
  message: 'Si la cuenta existe, recibirás instrucciones para restablecer la contraseña.',
}

export function createAccountController(service: AccountService): {
  invite: RequestHandler
  activate: RequestHandler
  requestPasswordReset: RequestHandler
  resetPassword: RequestHandler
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

      try {
        await service.requestPasswordReset(input.email)
      } catch (error) {
        if (!(error instanceof EmailDeliveryError)) throw error

        console.error('Password reset email delivery failed.', {
          providerStatus: error.statusCode,
        })
      }

      res.status(202).json(RESET_REQUEST_ACCEPTED)
    },

    resetPassword: async (req, res) => {
      const input = resetPasswordSchema.parse(req.body)
      await service.resetPassword(input.token, input.password)
      res.status(204).end()
    },
  }
}
