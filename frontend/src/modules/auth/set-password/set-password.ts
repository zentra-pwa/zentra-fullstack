import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

export const MIN_PASSWORD_LENGTH = 12

const encoder = new TextEncoder()

/** Misma política que el backend: mínimo de caracteres y el límite de bytes de bcrypt. */
export const isPasswordValid = (password: string) =>
  [...password].length >= MIN_PASSWORD_LENGTH && encoder.encode(password).length <= 72

const PATHS = {
  activate: '/api/auth/activation/confirm',
  reset: '/api/auth/password/reset',
}

export type PasswordAction = keyof typeof PATHS

export async function setPasswordWithToken(
  action: PasswordAction,
  token: string,
  password: string,
): Promise<{ error?: string }> {
  try {
    const response = await fetch(PATHS[action], {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    return response.ok ? {} : { error: await getErrorMessage(response) }
  } catch {
    return { error: CONNECTION_ERROR }
  }
}
