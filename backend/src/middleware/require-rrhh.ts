import type { RequestHandler } from 'express'
import { HttpError } from '../errors/http-error'

export const requireRrhh: RequestHandler = (_req, res, next) => {
  if (res.locals.authenticatedUser.role !== 'rrhh') {
    next(new HttpError(403, 'forbidden', 'Se requiere el rol de RR. HH.'))
    return
  }

  next()
}
