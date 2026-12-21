import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AccountService } from '../auth/account.types'
import { createAccountController } from '../controllers/account.controller'
import { requireRrhh } from '../middleware/require-rrhh'
import type { AuthRateLimiters } from '../middleware/rate-limit'

export function createAccountRouter(
  service: AccountService,
  authenticate: RequestHandler,
  limiters: Pick<AuthRateLimiters, 'changePassword' | 'forgotPassword' | 'token'>,
): Router {
  const router = Router()
  const controller = createAccountController(service)

  router.post('/invitations/:employeeId', authenticate, requireRrhh, controller.invite)
  router.post('/activation/confirm', limiters.token, controller.activate)
  router.post('/password/forgot', limiters.forgotPassword, controller.requestPasswordReset)
  router.post('/password/verify-code', limiters.token, controller.verifyResetCode)
  router.post('/password/reset', limiters.token, controller.resetPassword)
  router.post('/password/change', authenticate, limiters.changePassword, controller.changePassword)

  return router
}
