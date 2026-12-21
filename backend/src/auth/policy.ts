import type { RolUsuario } from '../db-types'

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const SESSION_ABSOLUTE_TTL_SECONDS = 7 * 24 * 60 * 60
// Tope global por cuenta contra ataques desde muchas IPs; el freno habitual es el límite por IP + correo.
export const LOGIN_MAX_FAILED_ATTEMPTS = 20
export const LOGIN_LOCKOUT_DURATION_MS = 15 * 60 * 1000

// Código de restablecimiento: el tope por hora evita ganar intentos pidiendo códigos nuevos.
export const RESET_CODE_MAX_ATTEMPTS = 5
export const RESET_CODES_PER_HOUR = 5

export const SESSION_INACTIVITY_LIMITS_MS: Record<RolUsuario, number> = {
  empleado: 8 * 60 * 60 * 1000,
  supervisor: 8 * 60 * 60 * 1000,
  rrhh: 30 * 60 * 1000,
}
