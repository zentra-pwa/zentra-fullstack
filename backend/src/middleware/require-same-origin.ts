import type { RequestHandler } from 'express'
import { HttpError } from '../errors/http-error'

export function createRequireSameOrigin(expectedOrigin: string): RequestHandler {
  return (req, _res, next) => {
    if (req.get('origin') !== expectedOrigin) {
      next(new HttpError(403, 'origin_not_allowed', 'Origen no permitido.'))
      return
    }

    next()
  }
}
