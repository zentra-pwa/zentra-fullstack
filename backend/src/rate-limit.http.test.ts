import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mock, test } from 'node:test'
import type { AuthService } from './auth/auth.types'
import type { AccountService } from './auth/account.types'
import { createApp } from './app'
import { HttpError } from './errors/http-error'
import { emptyEmployeeImportService } from './employees/test-support'
import type { AuthRateLimits } from './middleware/rate-limit'

const frontendOrigin = 'http://localhost:5173'
const rule = { limit: 2, windowMs: 60_000 }
const limits: AuthRateLimits = { login: rule, loginAccount: rule, forgotPassword: rule, token: rule, changePassword: rule }
// Límite por IP holgado para observar solo el de IP + correo.
const accountOnly: AuthRateLimits = { ...limits, login: { limit: 50, windowMs: 60_000 } }
const token = 'A'.repeat(43)
const password = 'A-long-enough-password-7'

interface Behaviour {
  loginFails: boolean
  resetFails: boolean
}

function build(behaviour: Behaviour, trustProxy?: false | string[], rateLimits = limits) {
  const authService: AuthService = {
    login: async () => {
      if (behaviour.loginFails) throw new HttpError(401, 'invalid_credentials', 'Credenciales inválidas.')
      return {
        accessToken: 't', employeeId: 1, expiresAt: new Date(Date.now() + 60_000),
        refreshToken: 'R'.repeat(43), role: 'empleado' as const, sessionId: 's',
      }
    },
    refresh: async () => { throw new Error('no esperado') },
    logout: async () => {},
  }
  const accountService: AccountService = {
    inviteEmployee: async () => {},
    activateAccount: async () => { throw new HttpError(400, 'invalid_token', 'Token inválido.') },
    requestPasswordReset: async () => {},
    verifyResetCode: async () => {
      if (behaviour.resetFails) throw new HttpError(400, 'invalid_reset_code', 'No.')
      return token
    },
    resetPassword: async () => {
      if (behaviour.resetFails) throw new HttpError(400, 'invalid_token', 'Token inválido.')
    },
    changePassword: async () => {
      if (behaviour.resetFails) throw new HttpError(400, 'invalid_current_password', 'No.')
    },
  }
  return createApp({
    accountService,
    appEnv: 'local',
    employeeImportService: emptyEmployeeImportService(),
    authService,
    authenticate: (req, res, next) => {
      res.locals.authenticatedUser = { employeeId: Number(req.get('x-test-user') ?? 1), role: 'empleado', sessionId: 's' }
      next()
    },
    checkDatabase: async () => {},
    frontendOrigin,
    rateLimits,
    secureCookies: false,
    sessionsService: { list: async () => [], revoke: async () => {} },
    trustProxy,
  })
}

async function withServer(app: ReturnType<typeof createApp>, run: (baseUrl: string) => Promise<void>) {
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

const post = (baseUrl: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: frontendOrigin, ...headers },
    body: JSON.stringify(body),
  })

const login = (baseUrl: string, headers?: Record<string, string>, email = 'a@example.com') =>
  post(baseUrl, '/api/auth/login', { email, password }, headers)

test('login blocks an IP after too many failed attempts with 429, Retry-After and the API error format', async () => {
  await withServer(build({ loginFails: true, resetFails: false }), async (baseUrl) => {
    // Correos distintos: así quien corta es el límite por IP y no el de IP + correo.
    assert.equal((await login(baseUrl, {}, 'b@example.com')).status, 401)
    assert.equal((await login(baseUrl, {}, 'c@example.com')).status, 401)

    const blocked = await login(baseUrl)
    assert.equal(blocked.status, 429)
    assert.ok(Number(blocked.headers.get('retry-after')) > 0)
    const body = await blocked.json() as { error: { code: string; message: string } }
    assert.equal(body.error.code, 'too_many_requests')
    assert.match(body.error.message, /Demasiados intentos/)
  })
})

test('login limits each IP and email pair, ignoring case and spaces, without affecting other emails', async () => {
  await withServer(build({ loginFails: true, resetFails: false }, false, accountOnly), async (baseUrl) => {
    assert.equal((await login(baseUrl)).status, 401)
    assert.equal((await login(baseUrl, {}, ' A@Example.COM ')).status, 401)
    assert.equal((await login(baseUrl)).status, 429)
    assert.equal((await login(baseUrl, {}, 'b@example.com')).status, 401)
  })
})

test('an attacker who exhausts an email from one IP does not block it from another IP', async () => {
  await withServer(build({ loginFails: true, resetFails: false }, ['loopback'], accountOnly), async (baseUrl) => {
    const from = (ip: string) => login(baseUrl, { 'x-forwarded-for': ip })
    assert.equal((await from('203.0.113.1')).status, 401)
    assert.equal((await from('203.0.113.1')).status, 401)
    assert.equal((await from('203.0.113.1')).status, 429)
    assert.equal((await from('203.0.113.2')).status, 401)
  })
})

test('successful logins do not count, so an office sharing one IP is not locked out', async () => {
  await withServer(build({ loginFails: false, resetFails: false }), async (baseUrl) => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      assert.equal((await login(baseUrl)).status, 200)
    }
  })
})

test('requests rejected by the origin check do not use up the login allowance', async () => {
  await withServer(build({ loginFails: true, resetFails: false }), async (baseUrl) => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      assert.equal((await login(baseUrl, { origin: 'http://evil.example' })).status, 403)
    }
    assert.equal((await login(baseUrl)).status, 401)
  })
})

test('password/forgot counts every request because each one sends an email', async () => {
  await withServer(build({ loginFails: false, resetFails: false }), async (baseUrl) => {
    const forgot = () => post(baseUrl, '/api/auth/password/forgot', { email: 'a@example.com' })
    assert.equal((await forgot()).status, 202)
    assert.equal((await forgot()).status, 202)
    assert.equal((await forgot()).status, 429)
  })
})

test('failed token redemptions share one allowance across password reset and activation', async () => {
  await withServer(build({ loginFails: false, resetFails: true }), async (baseUrl) => {
    const reset = () => post(baseUrl, '/api/auth/password/reset', { token, password })
    const activate = () => post(baseUrl, '/api/auth/activation/confirm', { token, password })
    assert.equal((await reset()).status, 400)
    assert.equal((await activate()).status, 400)
    assert.equal((await reset()).status, 429)
    assert.equal((await activate()).status, 429)
  })
})

test('wrong reset codes are limited per IP', async () => {
  await withServer(build({ loginFails: false, resetFails: true }), async (baseUrl) => {
    const verify = () => post(baseUrl, '/api/auth/password/verify-code', { email: 'a@example.com', code: '000000' })
    assert.equal((await verify()).status, 400)
    assert.equal((await verify()).status, 400)
    assert.equal((await verify()).status, 429)
  })
})

test('a successful password reset does not use up the token allowance', async () => {
  await withServer(build({ loginFails: false, resetFails: false }), async (baseUrl) => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal((await post(baseUrl, '/api/auth/password/reset', { token, password })).status, 204)
    }
  })
})

test('failed password changes are limited per user, not per IP', async () => {
  await withServer(build({ loginFails: false, resetFails: true }), async (baseUrl) => {
    const change = (user: string) => post(
      baseUrl,
      '/api/auth/password/change',
      { currentPassword: password, newPassword: `${password}-new` },
      { 'x-test-user': user },
    )
    assert.equal((await change('1')).status, 400)
    assert.equal((await change('1')).status, 400)
    assert.equal((await change('1')).status, 429)
    assert.equal((await change('2')).status, 400)
  })
})

test('blocking login does not affect other routes', async () => {
  await withServer(build({ loginFails: true, resetFails: false }), async (baseUrl) => {
    await login(baseUrl)
    await login(baseUrl)
    assert.equal((await login(baseUrl)).status, 429)
    assert.equal((await fetch(`${baseUrl}/api/health`)).status, 200)
    assert.equal((await post(baseUrl, '/api/auth/password/forgot', { email: 'a@example.com' })).status, 202)
  })
})

test('with a trusted proxy each client IP from X-Forwarded-For has its own allowance', async () => {
  await withServer(build({ loginFails: true, resetFails: false }, ['loopback']), async (baseUrl) => {
    const clientA = { 'x-forwarded-for': '203.0.113.10' }
    const clientB = { 'x-forwarded-for': '203.0.113.11' }
    await login(baseUrl, clientA)
    await login(baseUrl, clientA)
    assert.equal((await login(baseUrl, clientA)).status, 429)
    assert.equal((await login(baseUrl, clientB)).status, 401)
  })
})

test('without a trusted proxy a spoofed X-Forwarded-For cannot dodge the limit', async () => {
  const logged = mock.method(console, 'error', () => {}) // aviso de express-rate-limit por XFF sin proxy
  try {
    await withServer(build({ loginFails: true, resetFails: false }), async (baseUrl) => {
      await login(baseUrl, { 'x-forwarded-for': '203.0.113.10' })
      await login(baseUrl, { 'x-forwarded-for': '203.0.113.11' })
      assert.equal((await login(baseUrl, { 'x-forwarded-for': '203.0.113.12' })).status, 429)
    })
  } finally {
    logged.mock.restore()
  }
})

test('helmet security headers are present and the framework is not advertised', async () => {
  await withServer(build({ loginFails: false, resetFails: false }), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.match(response.headers.get('strict-transport-security') ?? '', /max-age=\d+/)
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN')
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin')
    assert.equal(response.headers.get('x-powered-by'), null)
  })
})
