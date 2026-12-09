import type { RequestHandler } from 'express'
import type { AuthRepository } from '../auth/auth.types'
import { SESSION_INACTIVITY_LIMITS_MS } from '../auth/policy'
import { HttpError } from '../errors/http-error'
import { verifyAccessToken } from '../security/access-tokens'

export function createAuthenticateMiddleware(
  repository: AuthRepository,
  accessTokenSecret: string,
  now: () => Date = () => new Date(),
): RequestHandler {
  return async (req, res, next) => {
    const authorization = req.get('authorization')
    const match = authorization?.match(/^Bearer ([^\s]+)$/i)

    if (!match) {
      next(new HttpError(401, 'unauthorized', 'Autenticación requerida.'))
      return
    }

    const tokenClaims = verifyAccessToken(match[1], accessTokenSecret)
    if (!tokenClaims) {
      next(new HttpError(401, 'unauthorized', 'Autenticación requerida.'))
      return
    }

    const result = await repository.validateAndTouchSession(
      tokenClaims.sessionId,
      now(),
      SESSION_INACTIVITY_LIMITS_MS,
    )

    if (result.kind !== 'active' || result.user.employeeId !== tokenClaims.employeeId) {
      next(new HttpError(401, 'unauthorized', 'La sesión ya no es válida.'))
      return
    }

    res.locals.authenticatedUser = result.user
    next()
  }
}
