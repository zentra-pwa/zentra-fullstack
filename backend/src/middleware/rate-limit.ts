import type { RequestHandler } from 'express'
import rateLimit from 'express-rate-limit'
import { HttpError } from '../errors/http-error'

export interface RateLimitRule {
  limit: number
  windowMs: number
}

export interface AuthRateLimits {
  /** Intentos de login fallidos por IP. */
  login: RateLimitRule
  /** Solicitudes de recuperación de contraseña por IP (cada una envía un correo). */
  forgotPassword: RateLimitRule
  /** Intentos fallidos de canje de token (activación y restablecimiento) por IP. */
  token: RateLimitRule
}

const MINUTE = 60_000

// Una oficina comparte IP pública: por eso login y token solo cuentan los intentos fallidos.
export const DEFAULT_AUTH_RATE_LIMITS: AuthRateLimits = {
  login: { limit: 10, windowMs: 15 * MINUTE },
  forgotPassword: { limit: 10, windowMs: 60 * MINUTE },
  token: { limit: 10, windowMs: 15 * MINUTE },
}

export interface AuthRateLimiters {
  login: RequestHandler
  forgotPassword: RequestHandler
  token: RequestHandler
}

function createRateLimiter(rule: RateLimitRule, skipSuccessfulRequests: boolean): RequestHandler {
  return rateLimit({
    ...rule,
    skipSuccessfulRequests,
    standardHeaders: 'draft-7', // también envía Retry-After al bloquear
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new HttpError(429, 'too_many_requests', 'Demasiados intentos. Inténtalo de nuevo más tarde.'))
    },
  })
}

export function createAuthRateLimiters(limits: AuthRateLimits = DEFAULT_AUTH_RATE_LIMITS): AuthRateLimiters {
  return {
    login: createRateLimiter(limits.login, true),
    forgotPassword: createRateLimiter(limits.forgotPassword, false),
    token: createRateLimiter(limits.token, true),
  }
}
