import type { RequestHandler } from 'express'
import rateLimit, { ipKeyGenerator, type Options } from 'express-rate-limit'
import { HttpError } from '../errors/http-error'
import { emailSchema } from '../schemas/email.schema'

export interface RateLimitRule {
  limit: number
  windowMs: number
}

export interface AuthRateLimits {
  /** Intentos de login fallidos por IP. */
  login: RateLimitRule
  /** Intentos de login fallidos por IP y correo: un atacante agota su cupo sin bloquear la cuenta a otras IPs. */
  loginAccount: RateLimitRule
  /** Solicitudes de recuperación de contraseña por IP (cada una envía un correo). */
  forgotPassword: RateLimitRule
  /** Intentos fallidos de canje de token (activación y restablecimiento) por IP. */
  token: RateLimitRule
  /** Cambios de contraseña fallidos por usuario: frena adivinar la actual con un token robado. */
  changePassword: RateLimitRule
}

const MINUTE = 60_000

// Una oficina comparte IP pública: por eso login y token solo cuentan los intentos fallidos.
export const DEFAULT_AUTH_RATE_LIMITS: AuthRateLimits = {
  login: { limit: 10, windowMs: 15 * MINUTE },
  loginAccount: { limit: 5, windowMs: 15 * MINUTE },
  forgotPassword: { limit: 10, windowMs: 60 * MINUTE },
  token: { limit: 10, windowMs: 15 * MINUTE },
  changePassword: { limit: 5, windowMs: 15 * MINUTE },
}

export interface AuthRateLimiters {
  login: RequestHandler[]
  forgotPassword: RequestHandler
  token: RequestHandler
  /** Va después de `authenticate`: usa el usuario autenticado como clave. */
  changePassword: RequestHandler
}

function createRateLimiter(
  rule: RateLimitRule,
  skipSuccessfulRequests: boolean,
  keyGenerator?: Options['keyGenerator'],
): RequestHandler {
  return rateLimit({
    ...rule,
    skipSuccessfulRequests,
    ...(keyGenerator && { keyGenerator }),
    standardHeaders: 'draft-7', // también envía Retry-After al bloquear
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new HttpError(429, 'too_many_requests', 'Demasiados intentos. Inténtalo de nuevo más tarde.'))
    },
  })
}

// El mismo correo que verá el controlador; si no es válido, comparte una sola clave por IP.
const ipAndEmailKey: Options['keyGenerator'] = (req) => {
  const email = emailSchema.safeParse(req.body?.email)
  return `${ipKeyGenerator(req.ip ?? '')}|${email.success ? email.data : ''}`
}

const employeeKey: Options['keyGenerator'] = (_req, res) =>
  String(res.locals.authenticatedUser.employeeId)

export function createAuthRateLimiters(limits: AuthRateLimits = DEFAULT_AUTH_RATE_LIMITS): AuthRateLimiters {
  return {
    login: [
      createRateLimiter(limits.login, true),
      createRateLimiter(limits.loginAccount, true, ipAndEmailKey),
    ],
    forgotPassword: createRateLimiter(limits.forgotPassword, false),
    token: createRateLimiter(limits.token, true),
    changePassword: createRateLimiter(limits.changePassword, true, employeeKey),
  }
}
