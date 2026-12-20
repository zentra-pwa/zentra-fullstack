import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

/** El API responde igual exista o no la cuenta: éxito solo significa «solicitud recibida». */
export async function requestPasswordReset(email: string): Promise<{ error?: string }> {
  try {
    const response = await fetch('/api/auth/password/forgot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    return response.ok ? {} : { error: await getErrorMessage(response) }
  } catch {
    return { error: CONNECTION_ERROR }
  }
}
