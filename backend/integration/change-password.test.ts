import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app'
import { emptyEmployeeImportService } from '../src/employees/test-support'
import { createAuthenticateMiddleware } from '../src/middleware/authenticate'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { KyselyAuthRepository } from '../src/repositories/auth.repository'
import { hashPassword } from '../src/security/passwords'
import { DefaultAccountService } from '../src/services/account.service'
import { DefaultAuthService } from '../src/services/auth.service'
import { DefaultSessionsService } from '../src/services/sessions.service'
import {
  cleanupEmployees,
  connectIntegrationDb,
  createEmployee,
  type IntegrationDb,
  type TestEmployee,
} from './support'

const origin = 'http://localhost:5173'
const secret = 'integration-only-access-token-secret-0123456789'
const OLD = 'The old secure password 7'
const NEW = 'A brand new secure password 7'

let it_db: IntegrationDb
let server: Server
let baseUrl: string
let accounts: KyselyAccountRepository
const sentTo: string[] = []

before(async () => {
  it_db = await connectIntegrationDb()
  accounts = new KyselyAccountRepository(it_db.app)
  const auth = new KyselyAuthRepository(it_db.app)
  const app = createApp({
    accountService: new DefaultAccountService(accounts, { send: async ({ to }) => { sentTo.push(to) } }, origin, secret),
    appEnv: 'local',
    authService: new DefaultAuthService(auth, secret),
    authenticate: createAuthenticateMiddleware(auth, secret),
    checkDatabase: async () => {},
    employeeImportService: emptyEmployeeImportService(),
    frontendOrigin: origin,
    secureCookies: false,
    sessionsService: new DefaultSessionsService(auth),
  })
  server = app.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  server?.close()
  if (!it_db) return
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

async function employeeWithPassword(): Promise<TestEmployee> {
  const employee = await createEmployee(it_db.admin)
  await it_db.admin
    .updateTable('usuario')
    .set({ password_hash: await hashPassword(OLD) })
    .where('empleado_id', '=', employee.id)
    .execute()
  return employee
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${baseUrl}/api/auth${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, ...headers },
    body: JSON.stringify(body),
  })
}

async function login(email: string, password: string) {
  const response = await post('/login', { email, password })
  assert.equal(response.status, 200)
  const { accessToken } = await response.json() as { accessToken: string }
  return {
    bearer: { authorization: `Bearer ${accessToken}` },
    cookie: response.headers.get('set-cookie')!.split(';')[0],
  }
}

const change = (headers: Record<string, string>, currentPassword: string, newPassword: string) =>
  post('/password/change', { currentPassword, newPassword }, headers)

const sessionsStatus = async (headers: Record<string, string>) =>
  (await fetch(`${baseUrl}/api/auth/sessions`, { headers })).status

async function errorCode(response: Response): Promise<string> {
  return (await response.json() as { error: { code: string } }).error.code
}

describe('POST /api/auth/password/change (HTTP + PostgreSQL)', () => {
  it('requires a valid session', async () => {
    assert.equal((await change({}, OLD, NEW)).status, 401)
    assert.equal((await change({ authorization: 'Bearer not-a-token' }, OLD, NEW)).status, 401)
  })

  it('rejects bad input and leaves the password and other sessions untouched', async () => {
    const employee = await employeeWithPassword()
    const mine = await login(employee.email, OLD)
    const other = await login(employee.email, OLD)

    for (const [current, next, code] of [
      ['not my password', NEW, 'invalid_current_password'],
      [OLD, 'short', 'invalid_request'],
      [OLD, 'x'.repeat(73), 'invalid_request'],
      [OLD, OLD, 'password_reuse'],
    ]) {
      const response = await change(mine.bearer, current, next)
      assert.equal(response.status, 400)
      assert.equal(await errorCode(response), code)
    }

    assert.equal(await sessionsStatus(other.bearer), 200)
    await login(employee.email, OLD)
  })

  it('changes the password, keeps this session and closes the rest', async () => {
    const employee = await employeeWithPassword()
    const mine = await login(employee.email, OLD)
    const other = await login(employee.email, OLD)
    const resetHash = `it-change-${employee.id}-${Date.now()}`
    await accounts.issuePasswordResetToken(employee.email, resetHash)

    assert.equal((await change(mine.bearer, OLD, NEW)).status, 204)
    assert.equal(sentTo.filter((to) => to === employee.email).length, 1)

    assert.equal((await post('/login', { email: employee.email, password: OLD })).status, 401)
    await login(employee.email, NEW)
    assert.equal(await sessionsStatus(mine.bearer), 200)
    assert.equal((await post('/refresh', {}, { cookie: mine.cookie })).status, 200)
    assert.equal(await sessionsStatus(other.bearer), 401)
    assert.equal((await post('/refresh', {}, { cookie: other.cookie })).status, 401)
    assert.equal(await accounts.getPasswordAccountForResetToken(resetHash), undefined)
  })

  it('does not change anything for an employee deactivated after logging in', async () => {
    const employee = await employeeWithPassword()
    const mine = await login(employee.email, OLD)
    await it_db.admin
      .updateTable('empleado')
      .set({ estado: 'inactivo' })
      .where('id', '=', employee.id)
      .execute()

    assert.notEqual((await change(mine.bearer, OLD, NEW)).status, 204)
    assert.equal(await accounts.getPasswordAccount(employee.id), undefined)
  })

  it('does not overwrite a password that changed in the meantime', async () => {
    const employee = await employeeWithPassword()

    assert.equal(
      await accounts.changePassword(employee.id, '00000000-0000-0000-0000-000000000000', 'stale-hash', 'x'),
      false,
    )
    await login(employee.email, OLD)
  })
})
