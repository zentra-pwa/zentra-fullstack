import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'
import { startSession, type Portal, type SessionUser } from '../session/session'

export type LoginResult = { user: SessionUser } | { error: string }

export async function login(email: string, password: string, portal: Portal): Promise<LoginResult> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, portal }),
    })

    if (!response.ok) return { error: await getErrorMessage(response) }

    const { accessToken, user } = await response.json() as { accessToken: string; user: SessionUser }
    startSession(accessToken, user)
    return { user }
  } catch {
    return { error: CONNECTION_ERROR }
  }
}
