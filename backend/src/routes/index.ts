import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AuthService, SessionsService } from '../auth/auth.types'
import { createAuthRouter } from './auth.routes'
import type { AccountService } from '../auth/account.types'
import { createAccountRouter } from './account.routes'
import { createSessionsRouter } from './sessions.routes'
import type { EmployeeImportService } from '../employees/employee-import.types'
import { createEmployeesRouter } from './employees.routes'
import { createAuthRateLimiters, type AuthRateLimits } from '../middleware/rate-limit'

export interface ApiRouterOptions {
  accountService: AccountService
  employeeImportService: EmployeeImportService
  authService: AuthService
  sessionsService: SessionsService
  authenticate: RequestHandler
  secureCookies: boolean
  frontendOrigin: string
  /** Solo para pruebas: sustituye los límites por IP de las rutas públicas de autenticación. */
  rateLimits?: AuthRateLimits
}

export function createApiRouter(options: ApiRouterOptions): Router {
  const router = Router()
  const limiters = createAuthRateLimiters(options.rateLimits)

  router.use(
    '/auth',
    createAuthRouter(
      options.authService,
      options.secureCookies,
      options.frontendOrigin,
      limiters.login,
    ),
  )
  router.use(
    '/auth',
    createAccountRouter(options.accountService, options.authenticate, limiters),
  )
  router.use(
    '/employees',
    createEmployeesRouter(options.employeeImportService, options.authenticate),
  )
  router.use(
    '/auth/sessions',
    createSessionsRouter(options.sessionsService, options.authenticate),
  )

  return router
}
