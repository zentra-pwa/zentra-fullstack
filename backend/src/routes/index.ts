import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AuthService, SessionsService } from '../auth/auth.types'
import { createAuthRouter } from './auth.routes'
import { createSessionsRouter } from './sessions.routes'

export interface ApiRouterOptions {
  authService: AuthService
  sessionsService: SessionsService
  authenticate: RequestHandler
  secureCookies: boolean
  frontendOrigin: string
}

export function createApiRouter(options: ApiRouterOptions): Router {
  const router = Router()

  router.use(
    '/auth',
    createAuthRouter(
      options.authService,
      options.secureCookies,
      options.frontendOrigin,
    ),
  )
  router.use(
    '/auth/sessions',
    createSessionsRouter(options.sessionsService, options.authenticate),
  )

  return router
}
