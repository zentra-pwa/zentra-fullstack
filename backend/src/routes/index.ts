import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { AuthService, SessionsService } from '../auth/auth.types'
import { createAuthRouter } from './auth.routes'
import type { AccountService } from '../auth/account.types'
import { createAccountRouter } from './account.routes'
import { createSessionsRouter } from './sessions.routes'
import type { EmployeeImportService } from '../employees/employee-import.types'
import { createEmployeesRouter } from './employees.routes'

export interface ApiRouterOptions {
  accountService: AccountService
  employeeImportService: EmployeeImportService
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
    '/auth',
    createAccountRouter(options.accountService, options.authenticate),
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
