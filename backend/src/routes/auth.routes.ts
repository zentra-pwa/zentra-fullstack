import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AuthService } from '../auth/auth.types'
import { createAuthController } from '../controllers/auth.controller'
import { createRequireSameOrigin } from '../middleware/require-same-origin'

export function createAuthRouter(
  service: AuthService,
  secureCookies: boolean,
  frontendOrigin: string,
  loginLimiters: RequestHandler[],
): Router {
  const router = Router()
  const controller = createAuthController(service, secureCookies)
  const requireSameOrigin = createRequireSameOrigin(frontendOrigin)

  router.post('/login', requireSameOrigin, ...loginLimiters, controller.login)
  router.post('/refresh', requireSameOrigin, controller.refresh)
  router.post('/logout', requireSameOrigin, controller.logout)

  return router
}
