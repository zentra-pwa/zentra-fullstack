import { emptyEmployeeImportService } from './employees/test-support'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import type { RequestHandler } from 'express'
import type {
  AuthService,
  SessionsService,
  SessionCredentials,
} from './auth/auth.types'
import type { AccountService } from './auth/account.types'
import { createApp } from './app'
import { HttpError } from './errors/http-error'
import { EmailDeliveryError } from './email/resend-email'
import { REFRESH_COOKIE_NAME } from './security/auth-cookies'

const frontendOrigin = 'http://localhost:5173'
const now = new Date('2026-12-08T12:00:00.000Z')
const sessionId = 'c71b69e6-34ea-45bd-a658-7f6d2500e847'

function emptyAccountService(): AccountService {
  return {
    inviteEmployee: async () => {},
    activateAccount: async () => {},
    requestPasswordReset: async () => {},
    verifyResetCode: async () => 'T'.repeat(43),
    resetPassword: async () => {},
    changePassword: async () => {},
  }
}

function credentials(refreshToken: string): SessionCredentials & { accessToken: string } {
  return {
    accessToken: 'signed-access-token',
    employeeId: 42,
    expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    refreshToken,
    role: 'empleado',
    sessionId,
  }
}

test('health reports the deployed commit, or null when it is unknown', async () => {
  const build = (commit?: string) => createApp({
    accountService: emptyAccountService(),
    appEnv: 'dev',
    employeeImportService: emptyEmployeeImportService(),
    authService: { login: async () => credentials('R'.repeat(43)), refresh: async () => credentials('N'.repeat(43)), logout: async () => {} },
    authenticate: (_req, _res, next) => next(),
    checkDatabase: async () => {},
    commit,
    frontendOrigin,
    secureCookies: true,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })
  const sha = 'abadeb8c0ffee00000000000000000000000dead'

  await withServer(build(sha), async (baseUrl) => {
    const body = await (await     fetch(`${baseUrl}/api/health`)).json()
    assert.deepEqual(body, { status: 'ok', app_env: 'dev', commit: sha, db: true })
  })
  await withServer(build(), async (baseUrl) => {
    const body = await (await     fetch(`${baseUrl}/api/health`)).json() as Record<string, unknown>
    assert.equal(body.commit, null)
  })
})

async function withServer(
  app: ReturnType<typeof createApp>,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0)
  await once(server, 'listening')

  try {
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
}

test('login requires same-origin requests and keeps refresh token out of the JSON body', async () => {
  const authService: AuthService = {
    login: async () => credentials('R'.repeat(43)),
    refresh: async () => credentials('N'.repeat(43)),
    logout: async () => {},
  }
  const sessionsService: SessionsService = {
    list: async () => [],
    revoke: async () => {},
  }
  const authenticate: RequestHandler = (req, res, next) => {
    if (req.get('authorization') !== 'Bearer test-access-token') {
      next(new HttpError(401, 'unauthorized', 'Autenticación requerida.'))
      return
    }

    res.locals.authenticatedUser = { employeeId: 42, role: 'empleado', sessionId }
    next()
  }
  const app = createApp({
    accountService: emptyAccountService(),
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService,
    authenticate,
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService,
  })

  await withServer(app, async (baseUrl) => {
    const denied = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'employee@example.com', password: 'a-password' }),
    })
    assert.equal(denied.status, 403)

    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: frontendOrigin,
      },
      body: JSON.stringify({ email: 'employee@example.com', password: 'a-password' }),
    })
    const body = await response.json() as Record<string, unknown>
    const cookie = response.headers.get('set-cookie')

    assert.equal(response.status, 200)
    assert.equal(body.accessToken, 'signed-access-token')
    assert.equal('refreshToken' in body, false)
    assert.match(cookie ?? '', /HttpOnly/)
    assert.match(cookie ?? '', /SameSite=Strict/)
    assert.match(cookie ?? '', /Path=\/api\/auth/)
    assert.doesNotMatch(cookie ?? '', /Secure/)
  })
})

test('session routes require authentication and revoke only through the session service', async () => {
  let revokedId: string | undefined
  const authService: AuthService = {
    login: async () => credentials('R'.repeat(43)),
    refresh: async () => credentials('N'.repeat(43)),
    logout: async () => {},
  }
  const sessionsService: SessionsService = {
    list: async () => [{
      id: sessionId,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      current: true,
    }],
    revoke: async (_user, id) => {
      revokedId = id
    },
  }
  const authenticate: RequestHandler = (req, res, next) => {
    if (req.get('authorization') !== 'Bearer test-access-token') {
      next(new HttpError(401, 'unauthorized', 'Autenticación requerida.'))
      return
    }

    res.locals.authenticatedUser = { employeeId: 42, role: 'empleado', sessionId }
    next()
  }
  const app = createApp({
    accountService: emptyAccountService(),
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService,
    authenticate,
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService,
  })

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/sessions`)
    assert.equal(response.status, 401)

    const listResponse = await fetch(`${baseUrl}/api/auth/sessions`, {
      headers: { authorization: 'Bearer test-access-token' },
    })
    assert.equal(listResponse.status, 200)

    const revokeResponse = await fetch(`${baseUrl}/api/auth/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: { authorization: 'Bearer test-access-token' },
    })
    assert.equal(revokeResponse.status, 204)
    assert.equal(revokedId, sessionId)
  })
})

test('refresh rotates the cookie and logout clears it', async () => {
  let logoutToken: string | undefined
  const authService: AuthService = {
    login: async () => credentials('R'.repeat(43)),
    refresh: async () => credentials('N'.repeat(43)),
    logout: async (token) => {
      logoutToken = token
    },
  }
  const sessionsService: SessionsService = {
    list: async () => [],
    revoke: async () => {},
  }
  const authenticate: RequestHandler = (_req, _res, next) => next()
  const app = createApp({
    accountService: emptyAccountService(),
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService,
    authenticate,
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService,
  })

  await withServer(app, async (baseUrl) => {
    const refreshResponse = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        cookie: `${REFRESH_COOKIE_NAME}=${'A'.repeat(43)}`,
        origin: frontendOrigin,
      },
    })
    assert.equal(refreshResponse.status, 200)
    assert.match(refreshResponse.headers.get('set-cookie') ?? '', /zentra_refresh=N{43}/)

    const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        cookie: `${REFRESH_COOKIE_NAME}=${'N'.repeat(43)}`,
        origin: frontendOrigin,
      },
    })
    assert.equal(logoutResponse.status, 204)
    assert.equal(logoutToken, 'N'.repeat(43))
    assert.match(logoutResponse.headers.get('set-cookie') ?? '', /Max-Age=0/)
  })
})

test('only RR. HH. can issue an employee invitation', async () => {
  let invitedEmployeeId: number | undefined
  const accountService: AccountService = {
    ...emptyAccountService(),
    inviteEmployee: async (employeeId) => {
      invitedEmployeeId = employeeId
    },
  }
  const authenticate: RequestHandler = (req, res, next) => {
    const role = req.get('x-test-role') === 'rrhh' ? 'rrhh' : 'empleado'
    res.locals.authenticatedUser = { employeeId: 7, role, sessionId }
    next()
  }
  const app = createApp({
    accountService,
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService: {
      login: async () => credentials('R'.repeat(43)),
      refresh: async () => credentials('N'.repeat(43)),
      logout: async () => {},
    },
    authenticate,
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })

  await withServer(app, async (baseUrl) => {
    const denied = await fetch(`${baseUrl}/api/auth/invitations/55`, { method: 'POST' })
    assert.equal(denied.status, 403)
    assert.equal(invitedEmployeeId, undefined)

    const response = await fetch(`${baseUrl}/api/auth/invitations/55`, {
      method: 'POST',
      headers: { 'x-test-role': 'rrhh' },
    })
    assert.equal(response.status, 202)
    assert.equal(invitedEmployeeId, 55)
  })
})

test('password reset request does not reveal provider delivery failures', async () => {
  const accountService: AccountService = {
    ...emptyAccountService(),
    requestPasswordReset: async () => {
      throw new EmailDeliveryError('provider rejected the message', 403)
    },
  }
  const app = createApp({
    accountService,
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService: {
      login: async () => credentials('R'.repeat(43)),
      refresh: async () => credentials('N'.repeat(43)),
      logout: async () => {},
    },
    authenticate: (_req, _res, next) => next(),
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/password/forgot`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'person@example.com' }),
    })
    const body = await response.json() as { message: string }

    assert.equal(response.status, 202)
    assert.match(body.message, /Si la cuenta existe/)
  })
})

test('password reset request answers without waiting for the email, so timing does not reveal accounts', async () => {
  const accountService: AccountService = {
    ...emptyAccountService(),
    // Nunca termina: si el endpoint lo esperara, la petición se quedaría colgada.
    requestPasswordReset: () => new Promise<void>(() => {}),
  }
  const app = createApp({
    accountService,
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService: {
      login: async () => credentials('R'.repeat(43)),
      refresh: async () => credentials('N'.repeat(43)),
      logout: async () => {},
    },
    authenticate: (_req, _res, next) => next(),
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/password/forgot`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(2000),
      body: JSON.stringify({ email: 'person@example.com' }),
    })
    const body = await response.json() as { message: string }

    assert.equal(response.status, 202)
    assert.match(body.message, /Si la cuenta existe/)
  })
})

test('verify-code returns the reset token without caching it and rejects malformed codes', async () => {
  const app = createApp({
    accountService: emptyAccountService(),
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService: {
      login: async () => credentials('R'.repeat(43)),
      refresh: async () => credentials('N'.repeat(43)),
      logout: async () => {},
    },
    authenticate: (_req, _res, next) => next(),
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })

  await withServer(app, async (baseUrl) => {
    const verify = (code: string) => fetch(`${baseUrl}/api/auth/password/verify-code`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'person@example.com', code }),
    })
    assert.equal((await verify('12345')).status, 400)

    const response = await verify('123456')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { token: 'T'.repeat(43) })
  })
})

test('activation and password reset token endpoints accept only valid new passwords', async () => {
  const completed: Array<{ action: string; token: string; password: string }> = []
  const accountService: AccountService = {
    ...emptyAccountService(),
    activateAccount: async (token, password) => {
      completed.push({ action: 'activate', token, password })
    },
    resetPassword: async (token, password) => {
      completed.push({ action: 'reset', token, password })
    },
  }
  const app = createApp({
    accountService,
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService: {
      login: async () => credentials('R'.repeat(43)),
      refresh: async () => credentials('N'.repeat(43)),
      logout: async () => {},
    },
    authenticate: (_req, _res, next) => next(),
    checkDatabase: async () => {},
    frontendOrigin,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
  })

  await withServer(app, async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/auth/activation/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'A'.repeat(43), password: 'short' }),
    })
    assert.equal(invalid.status, 400)
    assert.equal(completed.length, 0)

    const activation = await fetch(`${baseUrl}/api/auth/activation/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'A'.repeat(43), password: 'A secure password 7' }),
    })
    assert.equal(activation.status, 204)

    const reset = await fetch(`${baseUrl}/api/auth/password/reset`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'B'.repeat(43), password: 'Another safe password 7' }),
    })
    assert.equal(reset.status, 204)
    assert.deepEqual(completed, [
      { action: 'activate', token: 'A'.repeat(43), password: 'A secure password 7' },
      { action: 'reset', token: 'B'.repeat(43), password: 'Another safe password 7' },
    ])
  })
})
