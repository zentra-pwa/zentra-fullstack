import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { requestPasswordReset } from './forgot-password'

const respond = (status: number, body: string) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))

afterEach(() => vi.unstubAllGlobals())

describe('requestPasswordReset', () => {
  it('envía el correo y no devuelve error ante un 202', async () => {
    respond(202, '{}')

    await expect(requestPasswordReset('a@example.com')).resolves.toEqual({})
    expect(fetch).toHaveBeenCalledWith('/api/auth/password/forgot', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'a@example.com' }),
    }))
  })

  it('muestra el mensaje del API ante un 429', async () => {
    respond(429, JSON.stringify({ error: { message: 'Demasiados intentos.' } }))

    await expect(requestPasswordReset('a@example.com')).resolves.toEqual({ error: 'Demasiados intentos.' })
  })

  it('avisa cuando no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))

    await expect(requestPasswordReset('a@example.com')).resolves.toEqual({ error: CONNECTION_ERROR })
  })
})
