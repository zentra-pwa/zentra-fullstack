import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { LOGIN_MAX_FAILED_ATTEMPTS, SESSION_INACTIVITY_LIMITS_MS } from '../src/auth/policy'
import { KyselyAuthRepository } from '../src/repositories/auth.repository'
import {
  cleanupEmployees,
  connectIntegrationDb,
  createEmployee,
  randomTokenHash,
  type IntegrationDb,
} from './support'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

let it_db: IntegrationDb
let repo: KyselyAuthRepository

before(async () => {
  it_db = await connectIntegrationDb()
  repo = new KyselyAuthRepository(it_db.app)
})

after(async () => {
  if (!it_db) return
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

async function openSession(employeeId: number, portal: 'empleado' | 'backoffice' = 'empleado') {
  const refreshHash = randomTokenHash()
  const session = await repo.createSession(employeeId, refreshHash, portal)
  assert.ok(session, 'session should be created')
  return { ...session, refreshHash }
}

async function sessionRow(sessionId: string) {
  return it_db.admin
    .selectFrom('sesion')
    .selectAll()
    .where('id', '=', sessionId)
    .executeTakeFirstOrThrow()
}

describe('KyselyAuthRepository (PostgreSQL)', () => {
  describe('findAccountByEmail', () => {
    it('finds an account by lowercase email and ignores unknown ones', async () => {
      const employee = await createEmployee(it_db.admin, { role: 'rrhh' })

      const found = await repo.findAccountByEmail(employee.email)
      assert.equal(found?.employeeId, employee.id)
      assert.equal(found?.role, 'rrhh')
      assert.equal(found?.employeeState, 'activo')
      assert.ok(found?.activatedAt instanceof Date)

      assert.equal(await repo.findAccountByEmail('nobody@example.test'), undefined)
    })
  })

  describe('failed login attempts', () => {
    it('locks the account after the maximum attempts and restarts after the lock expires', async () => {
      const employee = await createEmployee(it_db.admin)
      const now = new Date()

      for (let i = 0; i < LOGIN_MAX_FAILED_ATTEMPTS; i++) await repo.recordFailedAttempt(employee.id, now)
      let account = await repo.findAccountByEmail(employee.email)
      assert.equal(account?.failedAttempts, LOGIN_MAX_FAILED_ATTEMPTS)
      assert.ok(account?.blockedUntil && account.blockedUntil > now)

      // While locked, further attempts do not change the counter.
      await repo.recordFailedAttempt(employee.id, now)
      account = await repo.findAccountByEmail(employee.email)
      assert.equal(account?.failedAttempts, LOGIN_MAX_FAILED_ATTEMPTS)

      // After the lock expires the counter starts again at 1.
      const later = new Date(now.getTime() + 16 * 60 * 1000)
      await repo.recordFailedAttempt(employee.id, later)
      account = await repo.findAccountByEmail(employee.email)
      assert.equal(account?.failedAttempts, 1)
      assert.equal(account?.blockedUntil, null)
    })

    it('resets the counter and records the last access', async () => {
      const employee = await createEmployee(it_db.admin)
      const now = new Date()
      await repo.recordFailedAttempt(employee.id, now)

      await repo.resetFailedAttempts(employee.id, now)

      const account = await repo.findAccountByEmail(employee.email)
      assert.equal(account?.failedAttempts, 0)
      const user = await it_db.admin
        .selectFrom('usuario')
        .select('ultimo_acceso')
        .where('empleado_id', '=', employee.id)
        .executeTakeFirstOrThrow()
      assert.equal(user.ultimo_acceso?.getTime(), now.getTime())
    })
  })

  describe('createSession', () => {
    it('creates a session with its first refresh token', async () => {
      const employee = await createEmployee(it_db.admin)
      const { sessionId, expiresAt, refreshHash } = await openSession(employee.id)

      const row = await sessionRow(sessionId)
      assert.equal(row.empleado_id, employee.id)
      assert.equal(row.portal, 'empleado')
      assert.equal(row.revocada_en, null)
      assert.equal(row.expira_absoluta_en.getTime(), expiresAt.getTime())

      const token = await it_db.admin
        .selectFrom('sesion_refresh_token')
        .select('rotado_en')
        .where('token_hash', '=', refreshHash)
        .executeTakeFirstOrThrow()
      assert.equal(token.rotado_en, null)
    })

    it('refuses non-activated accounts and inactive employees', async () => {
      const pending = await createEmployee(it_db.admin, { account: 'not-activated' })
      const suspended = await createEmployee(it_db.admin, { state: 'suspendido' })

      assert.equal(await repo.createSession(pending.id, randomTokenHash(), 'empleado'), undefined)
      assert.equal(await repo.createSession(suspended.id, randomTokenHash(), 'empleado'), undefined)
    })
  })

  describe('rotateRefreshToken', () => {
    const limits = SESSION_INACTIVITY_LIMITS_MS

    it('rotates the token and keeps the session active', async () => {
      const employee = await createEmployee(it_db.admin, { role: 'rrhh' })
      const session = await openSession(employee.id, 'backoffice')
      const next = randomTokenHash()

      const result = await repo.rotateRefreshToken(session.refreshHash, next, new Date(), limits)

      assert.equal(result.kind, 'rotated')
      if (result.kind === 'rotated') {
        assert.equal(result.credentials.sessionId, session.sessionId)
        assert.equal(result.credentials.portal, 'backoffice')
        assert.equal(result.credentials.employeeId, employee.id)
      }
      assert.equal((await sessionRow(session.sessionId)).revocada_en, null)
    })

    it('rejects unknown tokens', async () => {
      const result = await repo.rotateRefreshToken(
        randomTokenHash(),
        randomTokenHash(),
        new Date(),
        limits,
      )
      assert.deepEqual(result, { kind: 'rejected' })
    })

    it('revokes the session when a rotated token is reused', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)
      await repo.rotateRefreshToken(session.refreshHash, randomTokenHash(), new Date(), limits)

      const reuse = await repo.rotateRefreshToken(
        session.refreshHash,
        randomTokenHash(),
        new Date(),
        limits,
      )

      assert.deepEqual(reuse, { kind: 'rejected' })
      assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'refresh_reuse')
    })

    it('lets exactly one of two concurrent rotations of the same token win', async () => {
      // Warm the pool so both rotations really overlap, and repeat to expose races.
      await Promise.all([it_db.app.selectNoFrom((eb) => eb.val(1).as('n')).execute(),
        it_db.app.selectNoFrom((eb) => eb.val(1).as('n')).execute()])

      for (let i = 0; i < 10; i++) {
        const employee = await createEmployee(it_db.admin)
        const session = await openSession(employee.id)
        const now = new Date()

        const results = await Promise.allSettled([
          repo.rotateRefreshToken(session.refreshHash, randomTokenHash(), now, limits),
          repo.rotateRefreshToken(session.refreshHash, randomTokenHash(), now, limits),
        ])

        assert.ok(results.every((r) => r.status === 'fulfilled'), 'no rotation may throw')
        const kinds = results.map((r) => (r.status === 'fulfilled' ? r.value.kind : '')).sort()
        assert.deepEqual(kinds, ['rejected', 'rotated'])
        assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'refresh_reuse')
      }
    })

    it('revokes sessions that exceeded the inactivity limit', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)
      const later = new Date(Date.now() + limits.empleado + HOUR_MS)

      const result = await repo.rotateRefreshToken(
        session.refreshHash,
        randomTokenHash(),
        later,
        limits,
      )

      assert.deepEqual(result, { kind: 'rejected' })
      assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'inactivity_timeout')
    })

    it('revokes sessions past the absolute expiry', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)
      const later = new Date(session.expiresAt.getTime() + DAY_MS)

      const result = await repo.rotateRefreshToken(
        session.refreshHash,
        randomTokenHash(),
        later,
        limits,
      )

      assert.deepEqual(result, { kind: 'rejected' })
      const row = await sessionRow(session.sessionId)
      assert.equal(row.motivo_revocacion, 'absolute_timeout')
      assert.equal(row.revocada_en?.getTime(), session.expiresAt.getTime())
    })

    it('revokes the session when the employee is no longer active', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)
      await it_db.admin
        .updateTable('empleado')
        .set({ estado: 'inactivo' })
        .where('id', '=', employee.id)
        .execute()

      const result = await repo.rotateRefreshToken(
        session.refreshHash,
        randomTokenHash(),
        new Date(),
        limits,
      )

      assert.deepEqual(result, { kind: 'rejected' })
      assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'employee_deactivated')
    })
  })

  describe('validateAndTouchSession', () => {
    const limits = SESSION_INACTIVITY_LIMITS_MS

    it('accepts an active session and advances its last activity', async () => {
      const employee = await createEmployee(it_db.admin, { role: 'supervisor' })
      const session = await openSession(employee.id)
      const now = new Date(Date.now() + HOUR_MS)

      const result = await repo.validateAndTouchSession(session.sessionId, now, limits)

      assert.deepEqual(result, {
        kind: 'active',
        user: { employeeId: employee.id, role: 'supervisor', sessionId: session.sessionId, portal: 'empleado' },
      })
      assert.equal((await sessionRow(session.sessionId)).ultima_actividad_en.getTime(), now.getTime())
    })

    it('rejects unknown and revoked sessions', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)
      await repo.revokeOwnedSession(employee.id, session.sessionId, new Date())

      assert.deepEqual(
        await repo.validateAndTouchSession(session.sessionId, new Date(), limits),
        { kind: 'rejected' },
      )
      assert.deepEqual(
        await repo.validateAndTouchSession('00000000-0000-4000-8000-000000000000', new Date(), limits),
        { kind: 'rejected' },
      )
    })

    it('applies the shorter inactivity limit of the rrhh role', async () => {
      const rrhh = await createEmployee(it_db.admin, { role: 'rrhh' })
      const worker = await createEmployee(it_db.admin)
      const rrhhSession = await openSession(rrhh.id)
      const workerSession = await openSession(worker.id)
      const later = new Date(Date.now() + 2 * HOUR_MS)

      assert.equal((await repo.validateAndTouchSession(rrhhSession.sessionId, later, limits)).kind, 'rejected')
      assert.equal((await repo.validateAndTouchSession(workerSession.sessionId, later, limits)).kind, 'active')
      assert.equal((await sessionRow(rrhhSession.sessionId)).motivo_revocacion, 'inactivity_timeout')
    })
  })

  describe('session management', () => {
    it('lists only the active sessions of the employee, newest activity first', async () => {
      const employee = await createEmployee(it_db.admin)
      const other = await createEmployee(it_db.admin)
      const first = await openSession(employee.id)
      const second = await openSession(employee.id)
      const revoked = await openSession(employee.id)
      await openSession(other.id)
      await repo.revokeOwnedSession(employee.id, revoked.sessionId, new Date())
      await repo.validateAndTouchSession(
        first.sessionId,
        new Date(Date.now() + 1000),
        SESSION_INACTIVITY_LIMITS_MS,
      )

      const sessions = await repo.listSessions(employee.id, new Date(), SESSION_INACTIVITY_LIMITS_MS.empleado)

      assert.deepEqual(sessions.map((s) => s.id), [first.sessionId, second.sessionId])
    })

    it('does not revoke sessions owned by another employee', async () => {
      const owner = await createEmployee(it_db.admin)
      const attacker = await createEmployee(it_db.admin)
      const session = await openSession(owner.id)

      await repo.revokeOwnedSession(attacker.id, session.sessionId, new Date())

      assert.equal((await sessionRow(session.sessionId)).revocada_en, null)
    })

    it('revokes every open session of an employee with the given reason', async () => {
      const employee = await createEmployee(it_db.admin)
      const a = await openSession(employee.id)
      const b = await openSession(employee.id)

      await repo.revokeSessionsForEmployee(employee.id, 'role_changed', new Date())

      for (const session of [a, b]) {
        assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'role_changed')
      }
    })

    it('logs out through the refresh token', async () => {
      const employee = await createEmployee(it_db.admin)
      const session = await openSession(employee.id)

      await repo.logoutByRefreshToken(session.refreshHash, new Date())
      await repo.logoutByRefreshToken(randomTokenHash(), new Date())

      assert.equal((await sessionRow(session.sessionId)).motivo_revocacion, 'logout')
    })
  })
})
