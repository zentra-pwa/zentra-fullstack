import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { isPasswordValid } from './password-policy'
import { setPasswordWithToken } from './set-password'

afterEach(() => vi.unstubAllGlobals())

describe('isPasswordValid', () => {
  it.each([
    ['Caballo-Verde-7', true],
    ['Mi perro come 3 veces', true],
    ['Caballo-7ab', false], // 11 caracteres
    ['caballo-verde-7', false], // sin mayúscula
    ['Caballo-Verde-x', false], // sin número
    ['012345678910', false],
    ['A12345678901', false],
    ['Aaaaaaaaaaa1', false],
    ['Abcdefghijk1', false],
    ['Qwerty123456', false],
    ['Password1234', false],
    ['Contraseña2026', false],
    ['ZentraZentra1', false],
    [`Caballo-7${'x'.repeat(64)}`, false], // 73 bytes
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
