import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { KyselyAuthRepository } from '../src/repositories/auth.repository'
import {
  cleanupEmployees,
  connectIntegrationDb,
  createEmployee,
  randomTokenHash,
  type IntegrationDb,
} from './support'

let it_db: IntegrationDb
let repo: KyselyAccountRepository

before(async () => {
  it_db = await connectIntegrationDb()
  repo = new KyselyAccountRepository(it_db.app)
})

after(async () => {
  if (!it_db) return
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

let counter = 0
const tokenHash = () => `it-token-${process.pid}-${Date.now()}-${counter++}`

async function tokenRow(hash: string) {
  return it_db.admin
    .selectFrom('token_cuenta')
    .selectAll()
    .where('token_hash', '=', hash)
    .executeTakeFirstOrThrow()
}

describe('KyselyAccountRepository (PostgreSQL)', () => {
  describe('activation', () => {
    it('issues a usable token that expires after the configured hours', async () => {
      const employee = await createEmployee(it_db.admin, { account: null })
      const hash = tokenHash()

      const recipient = await repo.issueActivationToken(employee.id, hash)

      assert.deepEqual(recipient, {
        employeeEmail: employee.email,
        employeeName: 'Integration Test',
      })
      assert.equal(await repo.hasUsableActivationToken(hash), true)

      const org = await it_db.admin
        .selectFrom('organizacion')
        .select('vigencia_token_activacion_horas')
        .where('id', '=', 1)
        .executeTakeFirstOrThrow()
      const row = await tokenRow(hash)
      const hours = (row.vence_en.getTime() - row.creado_en.getTime()) / 3_600_000
      assert.ok(Math.abs(hours - org.vigencia_token_activacion_horas) < 0.01)
    })

    it('invalidates the previous token when a new one is issued', async () => {
      const employee = await createEmployee(it_db.admin, { account: null })
      const first = tokenHash()
      const second = tokenHash()

      await repo.issueActivationToken(employee.id, first)
      await repo.issueActivationToken(employee.id, second)

      assert.equal(await repo.hasUsableActivationToken(first), false)
      assert.equal(await repo.hasUsableActivationToken(second), true)
    })

    it('does not issue tokens for existing accounts, inactive or unknown employees', async () => {
      const withAccount = await createEmployee(it_db.admin)
      const inactive = await createEmployee(it_db.admin, { account: null, state: 'inactivo' })

      assert.equal(await repo.issueActivationToken(withAccount.id, tokenHash()), undefined)
      assert.equal(await repo.issueActivationToken(inactive.id, tokenHash()), undefined)
      assert.equal(await repo.issueActivationToken(2_000_000_000, tokenHash()), undefined)
    })

    it('rejects expired tokens', async () => {
      const employee = await createEmployee(it_db.admin, { account: null })
      const hash = tokenHash()
      await it_db.admin
        .insertInto('token_cuenta')
        .values({
          empleado_id: employee.id,
          proposito: 'activacion',
          token_hash: hash,
          creado_en: new Date(Date.now() - 48 * 3_600_000),
          vence_en: new Date(Date.now() - 24 * 3_600_000),
        })
        .execute()

      assert.equal(await repo.hasUsableActivationToken(hash), false)
      assert.equal(await repo.completeActivation(hash, 'hash'), false)
    })

    it('creates the account once and consumes the token', async () => {
      const employee = await createEmployee(it_db.admin, { account: null })
      const hash = tokenHash()
      await repo.issueActivationToken(employee.id, hash)

      assert.equal(await repo.completeActivation(hash, 'new-password-hash'), true)
      assert.equal(await repo.completeActivation(hash, 'other-hash'), false)

      const user = await it_db.admin
        .selectFrom('usuario')
        .selectAll()
        .where('empleado_id', '=', employee.id)
        .executeTakeFirstOrThrow()
      assert.equal(user.rol, 'empleado')
      assert.equal(user.password_hash, 'new-password-hash')
      assert.ok(user.activado_en)
      assert.ok((await tokenRow(hash)).usado_en)
    })

    it('activates only once when the same token is used concurrently', async () => {
      const employee = await createEmployee(it_db.admin, { account: null })
      const hash = tokenHash()
      await repo.issueActivationToken(employee.id, hash)

      const results = await Promise.all([
        repo.completeActivation(hash, 'hash-a'),
        repo.completeActivation(hash, 'hash-b'),
      ])

      assert.deepEqual(results.sort(), [false, true])
    })
  })

  describe('password reset', () => {
    it('does not issue tokens for unknown, non-activated or inactive accounts', async () => {
      const pending = await createEmployee(it_db.admin, { account: 'not-activated' })
      const inactive = await createEmployee(it_db.admin, { state: 'inactivo' })

      assert.equal(await repo.issuePasswordResetToken('nobody@example.test', tokenHash()), undefined)
      assert.equal(await repo.issuePasswordResetToken(pending.email, tokenHash()), undefined)
      assert.equal(await repo.issuePasswordResetToken(inactive.email, tokenHash()), undefined)
    })

    it('replaces the password, resets lockout, revokes sessions and consumes the token', async () => {
      const employee = await createEmployee(it_db.admin)
      const auth = new KyselyAuthRepository(it_db.app)
      const session = await auth.createSession(employee.id, randomTokenHash(), 'empleado')
      assert.ok(session)
      await auth.recordFailedAttempt(employee.id, new Date())
      const hash = tokenHash()

      const recipient = await repo.issuePasswordResetToken(employee.email, hash)
      assert.equal(recipient?.employeeEmail, employee.email)
      assert.deepEqual(await repo.getPasswordAccountForResetToken(hash), {
        passwordHash: 'integration-only-not-a-real-hash',
        employeeEmail: employee.email,
        employeeName: 'Integration Test',
      })

      assert.equal(await repo.completePasswordReset(hash, 'reset-password-hash'), true)
      assert.equal(await repo.completePasswordReset(hash, 'again'), false)
      assert.equal(await repo.getPasswordAccountForResetToken(hash), undefined)

      const user = await it_db.admin
        .selectFrom('usuario')
        .select(['password_hash', 'intentos_fallidos', 'bloqueado_hasta'])
        .where('empleado_id', '=', employee.id)
        .executeTakeFirstOrThrow()
      assert.equal(user.password_hash, 'reset-password-hash')
      assert.equal(user.intentos_fallidos, 0)

      const revoked = await it_db.admin
        .selectFrom('sesion')
        .select('motivo_revocacion')
        .where('id', '=', session.sessionId)
        .executeTakeFirstOrThrow()
      assert.equal(revoked.motivo_revocacion, 'password_change')
    })

    it('does not mix activation and reset tokens', async () => {
      const employee = await createEmployee(it_db.admin)
      const hash = tokenHash()
      await repo.issuePasswordResetToken(employee.email, hash)

      assert.equal(await repo.hasUsableActivationToken(hash), false)
      assert.equal(await repo.completeActivation(hash, 'hash'), false)
    })
  })
})
