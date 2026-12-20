import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

export interface SessionUser {
  employeeId: number
  role: 'empleado' | 'supervisor' | 'rrhh'
}

export type LoginResult = { user: SessionUser } | { error: string }

export async function login(email: string, password: string): Promise<LoginResult> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })

    if (!response.ok) return { error: await getErrorMessage(response) }

    // El access token no se guarda todavía: eso llega con el manejo de sesión.
    const { user } = await response.json() as { user: SessionUser }
    return { user }
  } catch {
    return { error: CONNECTION_ERROR }
  }
}
