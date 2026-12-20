import type { RequestHandler } from 'express'
import { HttpError } from '../errors/http-error'

export const requireRrhh: RequestHandler = (_req, res, next) => {
  const { role, portal } = res.locals.authenticatedUser
  if (role !== 'rrhh' || portal !== 'backoffice') {
    next(new HttpError(403, 'forbidden', 'Se requiere una sesión de RR. HH. en el backoffice.'))
    return
  }

  next()
}
