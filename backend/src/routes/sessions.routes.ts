import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { SessionsService } from '../auth/auth.types'
import { createSessionsController } from '../controllers/sessions.controller'

export function createSessionsRouter(
  service: SessionsService,
  authenticate: RequestHandler,
): Router {
  const router = Router()
  const controller = createSessionsController(service)

  router.use(authenticate)
  router.get('/', controller.list)
  router.delete('/:sessionId', controller.revoke)

  return router
}
