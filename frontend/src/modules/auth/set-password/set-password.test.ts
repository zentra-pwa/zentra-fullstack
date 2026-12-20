import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { isPasswordValid, setPasswordWithToken } from './set-password'

afterEach(() => vi.unstubAllGlobals())

describe('isPasswordValid', () => {
  it.each([
    ['a'.repeat(11), false],
    ['a'.repeat(12), true],
    ['a'.repeat(72), true],
    ['a'.repeat(73), false],
    ['ñ'.repeat(37), false], // 74 bytes
    ['😀'.repeat(6), false], // 6 caracteres aunque sean 12 unidades UTF-16
  ])('%s → %s', (password, expected) => {
    expect(isPasswordValid(password)).toBe(expected)
  })
})

describe('setPasswordWithToken', () => {
  it.each([
    ['activate', '/api/auth/activation/confirm'],
    ['reset', '/api/auth/password/reset'],
  ] as const)('%s envía token y contraseña a %s', async (action, path) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })))

    await expect(setPasswordWithToken(action, 'tok', 'clave')).resolves.toEqual({})
    expect(fetch).toHaveBeenCalledWith(path, expect.objectContaining({
      body: JSON.stringify({ token: 'tok', password: 'clave' }),
    }))
  })

  it('devuelve el mensaje del API si el enlace no sirve', async () => {
    const body = JSON.stringify({ error: { message: 'El enlace no es válido o ya expiró.' } })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 400 })))

    await expect(setPasswordWithToken('reset', 't', 'p')).resolves.toEqual({ error: 'El enlace no es válido o ya expiró.' })
  })

  it('avisa cuando no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))

    await expect(setPasswordWithToken('activate', 't', 'p')).resolves.toEqual({ error: CONNECTION_ERROR })
  })
})
