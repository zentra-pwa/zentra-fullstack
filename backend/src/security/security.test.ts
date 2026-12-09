import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  signAccessToken,
  verifyAccessToken,
} from './access-tokens'
import {
  REFRESH_COOKIE_PATH,
  REFRESH_COOKIE_NAME,
  readRefreshCookie,
  serializeClearedRefreshCookie,
  serializeRefreshCookie,
} from './auth-cookies'
import {
  hashPassword,
  isBcryptPasswordLengthValid,
  verifyPassword,
} from './passwords'
import {
  createRefreshToken,
  hashRefreshToken,
  isRefreshTokenFormatValid,
} from './refresh-tokens'

const tokenSecret = 'security-test-secret-containing-more-than-32-bytes'
const sessionId = 'c71b69e6-34ea-45bd-a658-7f6d2500e847'

test('access tokens are bound to their employee and session and reject another signing secret', () => {
  const token = signAccessToken(7, sessionId, tokenSecret)

  assert.deepEqual(verifyAccessToken(token, tokenSecret), {
    employeeId: 7,
    sessionId,
  })
  assert.equal(verifyAccessToken(token, `${tokenSecret}-wrong`), undefined)
})

test('refresh tokens have high-entropy opaque values and are stored as SHA-256 hashes', () => {
  const first = createRefreshToken()
  const second = createRefreshToken()
  const hash = hashRefreshToken(first)

  assert.equal(isRefreshTokenFormatValid(first), true)
  assert.notEqual(first, second)
  assert.equal(hash.length, 32)
  assert.notEqual(hash.toString('base64url'), first)
  assert.equal(isRefreshTokenFormatValid('not-a-refresh-token'), false)
})

test('refresh cookie is restricted to auth routes and cleared with matching attributes', () => {
  const serialized = serializeRefreshCookie('opaque-token', false, 3600)
  const cleared = serializeClearedRefreshCookie(false)

  assert.equal(readRefreshCookie(`${REFRESH_COOKIE_NAME}=opaque-token`), 'opaque-token')
  assert.match(serialized, new RegExp(`Path=${REFRESH_COOKIE_PATH.replaceAll('/', '\\/')}`))
  assert.match(serialized, /HttpOnly/)
  assert.match(serialized, /SameSite=Strict/)
  assert.doesNotMatch(serialized, /Secure/)
  assert.match(serializeRefreshCookie('opaque-token', true), /Secure/)
  assert.match(cleared, /Max-Age=0/)
  assert.match(cleared, /HttpOnly/)
  assert.match(cleared, /SameSite=Strict/)
})

test('bcrypt inputs respect the algorithm byte limit without counting characters only', () => {
  assert.equal(isBcryptPasswordLengthValid('a'.repeat(72)), true)
  assert.equal(isBcryptPasswordLengthValid('a'.repeat(73)), false)
  assert.equal(isBcryptPasswordLengthValid('é'.repeat(37)), false)
})

test('bcrypt password hashes verify only the original password', async () => {
  const hash = await hashPassword('a strong test password')

  assert.match(hash, /^\$2[ab]\$/)
  assert.equal(await verifyPassword('a strong test password', hash), true)
  assert.equal(await verifyPassword('a different password', hash), false)
})
