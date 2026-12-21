import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'

const user = { employeeId: 3, role: 'empleado', portal: 'empleado' } as const
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const renewed = () => json(200, { accessToken: 'nuevo', user })

let session: typeof import('./session')

beforeEach(async () => {
  vi.resetModules()
  session = await import('./session')
})
afterEach(() => vi.unstubAllGlobals())

describe('sesión', () => {
  it('hace una sola renovación aunque la pidan a la vez', async () => {
    const fetchMock = vi.fn(async () => renewed())
    vi.stubGlobal('fetch', fetchMock)

    await Promise.all([session.refreshSession(), session.refreshSession()])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(session.getSessionUser()).toEqual(user)
  })

  it('cierra la sesión si el servidor la rechaza, pero no por falta de conexión', async () => {
    session.startSession('viejo', user)

    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    await session.refreshSession()
    expect(session.getSessionUser()).toEqual(user)

    vi.stubGlobal('fetch', vi.fn(async () => json(401, {})))
    await session.refreshSession()
    expect(session.getSessionUser()).toBeNull()
  })

  it('ante un 401 renueva una vez y reintenta con el token nuevo', async () => {
    session.startSession('viejo', user)
    const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
      if (path === '/api/auth/refresh') return renewed()
      const fresh = new Headers(init?.headers).get('authorization') === 'Bearer nuevo'
      return json(fresh ? 200 : 401, {})
    })
    vi.stubGlobal('fetch', fetchMock)

    const responses = await Promise.all([session.apiFetch('/api/a'), session.apiFetch('/api/b')])

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(fetchMock.mock.calls.filter(([path]) => path === '/api/auth/refresh')).toHaveLength(1)
  })

  it('solo da la sesión por cerrada si el servidor la cerró', async () => {
    session.startSession('t', user)

    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    await expect(session.logout()).resolves.toBe(CONNECTION_ERROR)
    expect(session.getSessionUser()).toEqual(user)

    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })))
    await expect(session.logout()).resolves.toBe('')
    expect(session.getSessionUser()).toBeNull()
  })
})
