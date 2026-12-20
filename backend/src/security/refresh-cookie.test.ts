import { emptyEmployeeImportService } from '../employees/test-support'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import type { RequestHandler } from 'express'
import type { AuthService, SessionCredentials, SessionsService } from '../auth/auth.types'
import type { AccountService } from '../auth/account.types'
import { createApp } from '../app'
import { resolveAppEnv } from '../config/app-env'
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from './auth-cookies'

const frontendOrigin = 'http://localhost:5173'
const refreshToken = 'R'.repeat(43)
const nextRefreshToken = 'N'.repeat(43)

const authPaths = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout']

function credentials(token: string): SessionCredentials & { accessToken: string } {
  return {
    accessToken: 'signed-access-token',
    employeeId: 42,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    refreshToken: token,
    role: 'empleado',
    portal: 'empleado' as const,
    sessionId: 'c71b69e6-34ea-45bd-a658-7f6d2500e847',
  }
}

function buildApp(appEnvValue: string, onLogout: (token: string | undefined) => void) {
  const { appEnv, secureCookies } = resolveAppEnv(appEnvValue)
  const authService: AuthService = {
    login: async () => credentials(refreshToken),
    refresh: async () => credentials(nextRefreshToken),
    logout: async (token) => onLogout(token),
  }
  const sessionsService: SessionsService = { list: async () => [], revoke: async () => {} }
  const accountService: AccountService = {
    inviteEmployee: async () => {},
    activateAccount: async () => {},
    requestPasswordReset: async () => {},
    verifyResetCode: async () => 'T'.repeat(43),
    resetPassword: async () => {},
    changePassword: async () => {},
  }
  const authenticate: RequestHandler = (_req, _res, next) => next()

  return createApp({
    accountService,
    appEnv,
    employeeImportService: emptyEmployeeImportService(),
    authService,
    authenticate,
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies,
    sessionsService,
  })
}

interface ParsedCookie {
  name: string
  value: string
  flags: Set<string>
  values: Map<string, string>
}

function parseSetCookie(header: string): ParsedCookie {
  const [pair, ...attributes] = header.split('; ')
  const separator = pair.indexOf('=')
  const flags = new Set<string>()
  const values = new Map<string, string>()

  for (const attribute of attributes) {
    const [key, ...rest] = attribute.split('=')
    flags.add(key.toLowerCase())
    if (rest.length > 0) values.set(key.toLowerCase(), rest.join('='))
  }

  return { name: pair.slice(0, separator), value: pair.slice(separator + 1), flags, values }
}

async function setCookieFrom(
  baseUrl: string,
  path: string,
  headers: Record<string, string> = {},
): Promise<string> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: frontendOrigin, ...headers },
    body: path.endsWith('/login')
      ? JSON.stringify({ email: 'employee@example.com', password: 'a-password' })
      : undefined,
  })
  const cookies = response.headers.getSetCookie()
  assert.equal(cookies.length, 1, `${path} must emit exactly one Set-Cookie`)
  return cookies[0]
}

function assertAttributes(cookie: ParsedCookie, secure: boolean, label: string): void {
  assert.equal(cookie.name, REFRESH_COOKIE_NAME, label)
  assert.ok(cookie.flags.has('httponly'), `${label}: HttpOnly`)
  assert.equal(cookie.values.get('samesite'), 'Strict', `${label}: SameSite`)
  assert.equal(cookie.values.get('path'), REFRESH_COOKIE_PATH, `${label}: Path`)
  assert.equal(cookie.flags.has('secure'), secure, `${label}: Secure should be ${secure}`)
}

// Qué valor de APP_ENV activa Secure lo cubre config/app-env.test.ts.
const environments = [
  { appEnv: 'local', secure: false },
  { appEnv: 'dev', secure: true },
]

for (const { appEnv, secure } of environments) {
  test(`APP_ENV=${appEnv}: refresh cookie is ${secure ? 'Secure' : 'not Secure'} and the cleared cookie matches`, async () => {
    let logoutToken: string | undefined
    const server = buildApp(appEnv, (token) => { logoutToken = token }).listen(0)
    await once(server, 'listening')

    try {
      const address = server.address()
      assert.ok(address && typeof address !== 'string')
      const baseUrl = `http://127.0.0.1:${address.port}`
      const cookieHeader = { cookie: `${REFRESH_COOKIE_NAME}=${refreshToken}` }

      const login = parseSetCookie(await setCookieFrom(baseUrl, '/api/auth/login'))
      const refresh = parseSetCookie(await setCookieFrom(baseUrl, '/api/auth/refresh', cookieHeader))
      const logout = parseSetCookie(await setCookieFrom(baseUrl, '/api/auth/logout', cookieHeader))
      const rejectedRefresh = parseSetCookie(await setCookieFrom(baseUrl, '/api/auth/refresh'))

      assertAttributes(login, secure, 'login')
      assertAttributes(refresh, secure, 'refresh')
      assert.equal(login.value, refreshToken)
      assert.equal(refresh.value, nextRefreshToken)
      assert.equal(logoutToken, refreshToken)
      for (const path of authPaths) assert.ok(path.startsWith(`${REFRESH_COOKIE_PATH}/`), path)

      for (const [label, cleared] of [['logout', logout], ['refresh without cookie', rejectedRefresh]] as const) {
        assertAttributes(cleared, secure, `${label} (cleared)`)
        assert.equal(cleared.value, '', `${label}: value is empty`)
        assert.equal(cleared.values.get('max-age'), '0', `${label}: Max-Age=0`)
        assert.ok(cleared.flags.has('expires'), `${label}: Expires`)
        // The browser only deletes the cookie when name, Path and Secure match the issued one.
        assert.equal(cleared.flags.has('secure'), login.flags.has('secure'), `${label}: Secure matches issued cookie`)
        assert.equal(cleared.values.get('path'), login.values.get('path'), `${label}: Path matches issued cookie`)
      }
    } finally {
      const closed = once(server, 'close')
      server.close()
      await closed
    }
  })
}
