import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { getSessionUser } from '../session/session'
import { login } from './login'

const respond = (status: number, body: string) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))

afterEach(() => vi.unstubAllGlobals())

describe('login', () => {
  it('envía las credenciales con su portal y abre la sesión', async () => {
    const user = { employeeId: 3, role: 'rrhh', portal: 'backoffice' }
    respond(200, JSON.stringify({ accessToken: 't', user }))

    await expect(login('a@example.com', 'secreta', 'backoffice')).resolves.toEqual({ user })
    expect(getSessionUser()).toEqual(user)
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'a@example.com', password: 'secreta', portal: 'backoffice' }),
    }))
  })

  it('muestra el mensaje del API si lo rechaza', async () => {
    respond(401, JSON.stringify({ error: { message: 'Credenciales inválidas.' } }))

    await expect(login('a@example.com', 'x', 'empleado')).resolves.toEqual({ error: 'Credenciales inválidas.' })
  })

  it('usa un mensaje genérico si el error no es JSON', async () => {
    respond(502, '<html>')

    await expect(login('a@example.com', 'x', 'empleado')).resolves.toEqual({ error: 'No se pudo completar la solicitud.' })
  })

  it('avisa cuando no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))

    await expect(login('a@example.com', 'x', 'empleado')).resolves.toEqual({ error: CONNECTION_ERROR })
  })
})
