import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_ERROR } from '../../../api/errors'
import { toCode, verifyResetCode } from './verify-code'

afterEach(() => vi.unstubAllGlobals())

describe('toCode', () => {
  it('keeps at most six digits', () => {
    expect(toCode('123 456')).toBe('123456')
    expect(toCode('12a-3')).toBe('123')
    expect(toCode('0123456789')).toBe('012345')
  })
})

describe('verifyResetCode', () => {
  it('sends email and code, and returns the reset token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ token: 'abc' }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await verifyResetCode('ana@example.test', '012345')).toEqual({ token: 'abc' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/password/verify-code')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: 'ana@example.test', code: '012345' })
  })

  it('returns the API message for a wrong code and a connection message offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      Response.json({ error: { message: 'El código no es válido o ya expiró.' } }, { status: 400 }),
    ))
    expect(await verifyResetCode('a@b.com', '000000')).toEqual({ error: 'El código no es válido o ya expiró.' })

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    expect(await verifyResetCode('a@b.com', '000000')).toEqual({ error: CONNECTION_ERROR })
  })
})
