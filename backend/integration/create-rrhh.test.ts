import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { createRrhhAccount } from '../src/scripts/create-rrhh'
import { verifyPassword } from '../src/security/passwords'
import { DefaultAccountService } from '../src/services/account.service'
import { cleanupEmployees, connectIntegrationDb, createEmployee, type IntegrationDb } from './support'

let it_db: IntegrationDb
const createdIds: number[] = []

before(async () => {
  it_db = await connectIntegrationDb()
})

after(async () => {
  if (!it_db) return
  if (createdIds.length > 0) {
    await it_db.admin.deleteFrom('token_cuenta').where('empleado_id', 'in', createdIds).execute()
    await it_db.admin.deleteFrom('usuario').where('empleado_id', 'in', createdIds).execute()
    await it_db.admin.deleteFrom('empleado').where('id', 'in', createdIds).execute()
  }
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

const account = (id: number) => it_db.admin
  .selectFrom('usuario')
  .select(['rol', 'password_hash'])
  .where('empleado_id', '=', id)
  .executeTakeFirstOrThrow()

describe('createRrhhAccount', () => {
  it('creates employee and rrhh account, and the printed token sets the password', async () => {
    const input = {
      email: `it-${randomUUID()}@example.test`,
      nombres: 'Primera',
      apellidos: 'Cuenta',
      documento: randomBytes(4).readUInt32BE(0).toString().padStart(11, '8'),
      cargoId: 1,
      jornadaId: 1,
    }
    const result = await createRrhhAccount(it_db.app, input)
    createdIds.push(result.employeeId)

    assert.equal(result.outcome, 'created')
    assert.equal((await account(result.employeeId)).rol, 'rrhh')
    assert.ok(result.resetToken)

    // Repetirlo antes de definir la contraseña entrega un enlace nuevo.
    const again = await createRrhhAccount(it_db.app, input)
    assert.equal(again.outcome, 'unchanged')
    assert.ok(again.resetToken && again.resetToken !== result.resetToken)

    const service = new DefaultAccountService(
      new KyselyAccountRepository(it_db.app),
      { send: async () => {} },
      'http://localhost:5173',
      'integration-only-reset-code-secret-0123456789',
    )
    await assert.rejects(service.resetPassword(result.resetToken, 'A brand new secure password 7'))
    await service.resetPassword(again.resetToken, 'A brand new secure password 7')

    assert.ok(await verifyPassword('A brand new secure password 7', (await account(result.employeeId)).password_hash))
    assert.equal((await createRrhhAccount(it_db.app, input)).resetToken, undefined)
  })

  it('only promotes an existing account with promote', async () => {
    const employee = await createEmployee(it_db.admin)

    await assert.rejects(createRrhhAccount(it_db.app, { email: employee.email }), /--promote/)
    assert.equal((await account(employee.id)).rol, 'empleado')

    const result = await createRrhhAccount(it_db.app, { email: employee.email, promote: true })
    assert.equal(result.outcome, 'promoted')
    assert.equal(result.resetToken, undefined)
    assert.equal((await account(employee.id)).rol, 'rrhh')
  })

  it('asks for the employee data and rejects an inactive employee', async () => {
    await assert.rejects(createRrhhAccount(it_db.app, { email: 'nadie@example.test' }), /Cargos:/)

    const inactive = await createEmployee(it_db.admin, { account: null, state: 'inactivo' })
    await assert.rejects(createRrhhAccount(it_db.app, { email: inactive.email }))
  })
})
