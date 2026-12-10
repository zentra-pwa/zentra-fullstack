import type { RequestHandler } from 'express'
import type { SessionsService } from '../auth/auth.types'
import { HttpError } from '../errors/http-error'
import { sessionIdSchema } from '../schemas/auth.schemas'

export function createSessionsController(service: SessionsService): {
  list: RequestHandler
  revoke: RequestHandler
} {
  return {
    list: async (_req, res) => {
      const user = res.locals.authenticatedUser
      res.status(200).json({ sessions: await service.list(user) })
    },

    revoke: async (req, res) => {
      const sessionId = sessionIdSchema.safeParse(req.params.sessionId)
      if (!sessionId.success) {
        throw new HttpError(400, 'invalid_session_id', 'Identificador de sesión inválido.')
      }

      const user = res.locals.authenticatedUser
      await service.revoke(user, sessionId.data)
      res.status(204).end()
    },
  }
}
