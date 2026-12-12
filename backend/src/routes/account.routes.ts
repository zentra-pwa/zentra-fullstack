import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AccountService } from '../auth/account.types'
import { createAccountController } from '../controllers/account.controller'
import { requireRrhh } from '../middleware/require-rrhh'

export function createAccountRouter(
  service: AccountService,
  authenticate: RequestHandler,
): Router {
  const router = Router()
  const controller = createAccountController(service)

  router.post('/invitations/:employeeId', authenticate, requireRrhh, controller.invite)
  router.post('/activation/confirm', controller.activate)
  router.post('/password/forgot', controller.requestPasswordReset)
  router.post('/password/reset', controller.resetPassword)

  return router
}
