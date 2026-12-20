import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

export const CODE_LENGTH = 6

/** Deja solo los dígitos, para que pegar "123 456" o "123-456" funcione. */
export function toCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH)
}

export async function verifyResetCode(email: string, code: string): Promise<{ token: string } | { error: string }> {
  try {
    const response = await fetch('/api/auth/password/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    })

    if (!response.ok) return { error: await getErrorMessage(response) }

    const { token } = await response.json() as { token: string }
    return { token }
  } catch {
    return { error: CONNECTION_ERROR }
  }
}
