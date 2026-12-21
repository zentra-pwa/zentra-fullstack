import { CONNECTION_ERROR, getErrorMessage } from '../../../api/errors'

export type Portal = 'empleado' | 'backoffice'

export interface SessionUser {
  employeeId: number
  role: 'empleado' | 'supervisor' | 'rrhh'
  portal: Portal
}

// El access token vive solo en memoria; lo que sobrevive a recargar es la cookie HttpOnly de refresh.
let accessToken: string | undefined
/** `undefined`: todavía no se sabe; `null`: sin sesión. */
let user: SessionUser | null | undefined
let pendingRefresh: Promise<void> | undefined
const listeners = new Set<() => void>()

function setSession(nextUser: SessionUser | null, token?: string): void {
  user = nextUser
  accessToken = token
  listeners.forEach((listener) => listener())
}

export function startSession(token: string, nextUser: SessionUser): void {
  setSession(nextUser, token)
}

export const getSessionUser = () => user

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

async function requestRefresh(): Promise<void> {
  try {
    // `keepalive`: si se recarga a mitad, la respuesta llega igual y su cookie nueva no se pierde.
    const response = await fetch('/api/auth/refresh', { method: 'POST', keepalive: true })
    if (response.ok) {
      const body = await response.json() as { accessToken: string; user: SessionUser }
      startSession(body.accessToken, body.user)
      return
    }
    if (response.status === 401) return setSession(null)
  } catch {
    // Sin conexión no se sabe si la sesión sigue viva: se conserva la que hubiera.
  }
  if (user === undefined) setSession(null)
}

/**
 * Una sola renovación a la vez, también entre pestañas: el backend revoca la sesión
 * si recibe dos veces el mismo refresh token.
 */
export function refreshSession(): Promise<void> {
  const locks = globalThis.navigator?.locks
  pendingRefresh ??= (locks ? locks.request('zentra-session-refresh', requestRefresh) : requestRefresh())
    .finally(() => { pendingRefresh = undefined })
  return pendingRefresh
}

/** `fetch` con el access token; ante un 401 renueva la sesión y reintenta una vez. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers)
    if (accessToken) headers.set('authorization', `Bearer ${accessToken}`)
    return fetch(path, { ...init, headers })
  }

  const usedToken = accessToken
  const response = await send()
  if (response.status !== 401) return response

  // Si otra petición ya renovó el token mientras tanto, basta con reintentar.
  if (accessToken === usedToken) await refreshSession()
  return accessToken && accessToken !== usedToken ? send() : response
}

/** Devuelve el mensaje de error, o `''` si la sesión quedó cerrada. */
export async function logout(): Promise<string> {
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    // Si el servidor no la cerró, no se aparenta lo contrario.
    if (!response.ok) return await getErrorMessage(response)
  } catch {
    return CONNECTION_ERROR
  }
  setSession(null)
  return ''
}
