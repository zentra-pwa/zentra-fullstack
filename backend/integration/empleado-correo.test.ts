import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { KyselyAuthRepository } from '../src/repositories/auth.repository'
import {
  cleanupEmployees,
  connectIntegrationDb,
  createEmployee,
  type IntegrationDb,
} from './support'

let it_db: IntegrationDb

before(async () => {
  it_db = await connectIntegrationDb()
})

after(async () => {
  if (!it_db) return
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

describe('empleado.correo normalizado', () => {
  it('el login encuentra la cuenta comparando directo con la columna', async () => {
    const employee = await createEmployee(it_db.admin)
    const found = await new KyselyAuthRepository(it_db.app).findAccountByEmail(employee.email)

    assert.equal(found?.employeeId, employee.id)
  })

  it('el CHECK rechaza correos con mayúsculas o espacios', async () => {
    const employee = await createEmployee(it_db.admin, { account: null })

    for (const correo of [employee.email.toUpperCase(), ` ${employee.email} `]) {
      await assert.rejects(
        it_db.admin.updateTable('empleado').set({ correo }).where('id', '=', employee.id).execute(),
        { code: '23514' },
      )
    }
  })
})
