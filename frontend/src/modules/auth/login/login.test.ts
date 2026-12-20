import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { login } from './login'

const respond = (status: number, body: string) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))

afterEach(() => vi.unstubAllGlobals())

describe('login', () => {
  it('envía las credenciales y devuelve el usuario', async () => {
    respond(200, JSON.stringify({ accessToken: 't', user: { employeeId: 3, role: 'rrhh' } }))

    await expect(login('a@example.com', 'secreta')).resolves.toEqual({ user: { employeeId: 3, role: 'rrhh' } })
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'a@example.com', password: 'secreta' }),
    }))
  })

  it.each([
    [401, 'Credenciales inválidas.'],
    [429, 'Demasiados intentos. Inténtalo de nuevo más tarde.'],
  ])('muestra el mensaje del API ante un %i', async (status, message) => {
    respond(status, JSON.stringify({ error: { message } }))

    await expect(login('a@example.com', 'x')).resolves.toEqual({ error: message })
  })

  it('usa un mensaje genérico si el error no es JSON', async () => {
    respond(502, '<html>')

    await expect(login('a@example.com', 'x')).resolves.toEqual({ error: 'No se pudo completar la solicitud.' })
  })

  it('avisa cuando no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))

    await expect(login('a@example.com', 'x')).resolves.toEqual({ error: CONNECTION_ERROR })
  })
})
