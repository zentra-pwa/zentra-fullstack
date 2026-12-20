import assert from 'node:assert/strict'
import { test } from 'node:test'
import bcrypt from 'bcrypt'
import type { PortalSesion } from '../db-types'
import type {
  ActiveSession,
  AuthRepository,
  LoginAccount,
  RefreshResult,
  SessionValidationResult,
} from './auth.types'
import { DefaultAuthService } from '../services/auth.service'
import { verifyAccessToken } from '../security/access-tokens'
import { DefaultSessionsService } from '../services/sessions.service'
import { hashRefreshToken } from '../security/refresh-tokens'

const secret = 'unit-test-access-token-secret-at-least-32-bytes'
const now = new Date('2026-12-08T12:00:00.000Z')
const sessionId = 'c71b69e6-34ea-45bd-a658-7f6d2500e847'

class FakeAuthRepository implements AuthRepository {
  account: LoginAccount | undefined
  failedAttempts = 0
  resetCount = 0
  createdEmployeeId: number | undefined
  createdTokenHash: Buffer | undefined
  createdPortal: string | undefined
  rotatedFromHash: Buffer | undefined
  rotatedToHash: Buffer | undefined
  refreshResult: RefreshResult = { kind: 'rejected' }
  sessions: ActiveSession[] = []
  listedEmployeeId: number | undefined
  listedInactivityLimit: number | undefined
  revokedSession: { employeeId: number; sessionId: string } | undefined

  async findAccountByEmail(email: string): Promise<LoginAccount | undefined> {
    assert.equal(email, email.toLowerCase())
    return this.account
  }

  async recordFailedAttempt(): Promise<void> {
    this.failedAttempts += 1
  }

  async resetFailedAttempts(): Promise<void> {
    this.resetCount += 1
  }

  async createSession(employeeId: number, refreshTokenHash: Buffer, portal: PortalSesion): Promise<{
    sessionId: string
    expiresAt: Date
  }> {
    this.createdEmployeeId = employeeId
    this.createdTokenHash = refreshTokenHash
    this.createdPortal = portal
    return {
      sessionId,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    }
  }

  async rotateRefreshToken(
    refreshTokenHash: Buffer,
    nextRefreshTokenHash: Buffer,
  ): Promise<RefreshResult> {
    this.rotatedFromHash = refreshTokenHash
    this.rotatedToHash = nextRefreshTokenHash
    return this.refreshResult
  }

  async logoutByRefreshToken(): Promise<void> {}

  async validateAndTouchSession(): Promise<SessionValidationResult> {
    return { kind: 'rejected' }
  }

  async listSessions(
    employeeId: number,
    _at: Date,
    inactivityLimitMs: number,
  ): Promise<ActiveSession[]> {
    this.listedEmployeeId = employeeId
    this.listedInactivityLimit = inactivityLimitMs
    return this.sessions
  }

  async revokeOwnedSession(employeeId: number, id: string): Promise<void> {
    this.revokedSession = { employeeId, sessionId: id }
  }

  async revokeSessionsForEmployee(): Promise<void> {}
}

function activeAccount(passwordHash: string): LoginAccount {
  return {
    employeeId: 42,
    role: 'empleado',
    passwordHash,
    activatedAt: now,
    failedAttempts: 0,
    blockedUntil: null,
    employeeState: 'activo',
  }
}

test('login creates independent access and refresh credentials for an active account', async () => {
  const passwordHash = await bcrypt.hash('correct horse battery staple', 4)
  const repository = new FakeAuthRepository()
  repository.account = activeAccount(passwordHash)
  const service = new DefaultAuthService(repository, secret, () => now)

  const credentials = await service.login('employee@example.com', 'correct horse battery staple', 'empleado')

  assert.equal(credentials.employeeId, 42)
  assert.equal(credentials.sessionId, sessionId)
  assert.equal(credentials.role, 'empleado')
  assert.equal(credentials.refreshToken.length, 43)
  assert.equal(repository.createdEmployeeId, 42)
  assert.equal(repository.createdTokenHash?.length, 32)
  assert.equal(repository.createdTokenHash?.equals(hashRefreshToken(credentials.refreshToken)), true)
  assert.equal(repository.resetCount, 1)
  assert.deepEqual(
    verifyAccessToken(credentials.accessToken, secret),
    { employeeId: 42, sessionId },
  )
})

test('invalid credentials use the same error and increment the account failure counter', async () => {
  const passwordHash = await bcrypt.hash('the right password', 4)
  const repository = new FakeAuthRepository()
  repository.account = activeAccount(passwordHash)
  const service = new DefaultAuthService(repository, secret, () => now)

  await assert.rejects(
    service.login('employee@example.com', 'wrong password', 'empleado'),
    (error: unknown) => {
      assert.equal((error as { status?: number }).status, 401)
      assert.equal((error as { code?: string }).code, 'invalid_credentials')
      return true
    },
  )
  assert.equal(repository.failedAttempts, 1)
})

test('inactive, pending and locked accounts cannot obtain a session, even with the right password', async () => {
  const passwordHash = await bcrypt.hash('correct password', 4)
  const cases: [string, Partial<LoginAccount>][] = [
    ['inactive employee', { employeeState: 'inactivo' }],
    ['pending activation', { activatedAt: null }],
    ['inside the lockout window', { blockedUntil: new Date(now.getTime() + 60_000) }],
  ]

  for (const [label, overrides] of cases) {
    const repository = new FakeAuthRepository()
    repository.account = { ...activeAccount(passwordHash), ...overrides }
    const service = new DefaultAuthService(repository, secret, () => now)

    await assert.rejects(service.login('employee@example.com', 'correct password', 'empleado'), label)
    assert.equal(repository.createdEmployeeId, undefined, label)
    assert.equal(repository.failedAttempts, 0, label)
  }
})

test('the backoffice only opens a session for RR. HH., without counting a failed attempt', async () => {
  const passwordHash = await bcrypt.hash('correct password', 4)

  for (const role of ['empleado', 'supervisor', 'rrhh'] as const) {
    const repository = new FakeAuthRepository()
    repository.account = { ...activeAccount(passwordHash), role }
    const service = new DefaultAuthService(repository, secret, () => now)
    const login = service.login('employee@example.com', 'correct password', 'backoffice')

    if (role === 'rrhh') {
      assert.equal((await login).portal, 'backoffice')
      assert.equal(repository.createdPortal, 'backoffice')
    } else {
      await assert.rejects(login, { status: 401, code: 'invalid_credentials' }, role)
      assert.equal(repository.createdEmployeeId, undefined, role)
      assert.equal(repository.failedAttempts, 0, role)
    }
  }
})

test('refresh returns the exact new opaque token whose hash is persisted', async () => {
  const repository = new FakeAuthRepository()
  repository.refreshResult = {
    kind: 'rotated',
    credentials: {
      employeeId: 42,
      role: 'empleado',
      sessionId,
      portal: 'empleado',
      expiresAt: new Date(now.getTime() + 60_000),
    },
  }
  const service = new DefaultAuthService(repository, secret, () => now)

  const credentials = await service.refresh('A'.repeat(43))

  assert.equal(credentials.refreshToken.length, 43)
  assert.equal(repository.rotatedFromHash?.equals(hashRefreshToken('A'.repeat(43))), true)
  assert.equal(repository.rotatedToHash?.equals(hashRefreshToken(credentials.refreshToken)), true)
})

test('refresh rejects unknown or replayed token results', async () => {
  const repository = new FakeAuthRepository()
  const service = new DefaultAuthService(repository, secret, () => now)

  await assert.rejects(service.refresh('A'.repeat(43)), (error: unknown) => {
    assert.equal((error as { status?: number }).status, 401)
    return true
  })
})

test('session listing scopes the query and applies the current role inactivity limit', async () => {
  const repository = new FakeAuthRepository()
  repository.sessions = [{
    id: sessionId,
    createdAt: now,
    lastActivityAt: now,
    expiresAt: new Date(now.getTime() + 60_000),
  }]
  const service = new DefaultSessionsService(repository, () => now)

  const sessions = await service.list({
    employeeId: 42,
    role: 'rrhh',
    sessionId,
    portal: 'backoffice',
  })

  assert.equal(repository.listedEmployeeId, 42)
  assert.equal(repository.listedInactivityLimit, 30 * 60 * 1000)
  assert.equal(sessions[0].current, true)
})

test('revoking a listed session always scopes the operation to the authenticated employee', async () => {
  const repository = new FakeAuthRepository()
  const service = new DefaultSessionsService(repository, () => now)

  await service.revoke({ employeeId: 42, role: 'empleado', sessionId, portal: 'empleado' }, sessionId)

  assert.deepEqual(repository.revokedSession, { employeeId: 42, sessionId })
})
