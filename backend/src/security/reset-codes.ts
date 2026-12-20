import { createHmac, randomInt } from 'node:crypto'

export function createResetCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

/**
 * Seis dígitos se recorren enteros: un hash sin clave se revertiría con la base en la mano.
 * Incluye al empleado porque `token_hash` es único y dos personas pueden recibir el mismo número.
 */
export function hashResetCode(secret: string, employeeId: number, code: string): string {
  return createHmac('sha256', secret)
    .update(`zentra:password-reset-code:${employeeId}:${code}`, 'utf8')
    .digest('hex')
}
