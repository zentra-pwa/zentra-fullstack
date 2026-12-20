import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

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
