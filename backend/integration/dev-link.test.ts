import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { createActivationLink, createResetLink, isLocalDatabaseUrl } from '../src/scripts/dev-link'
import { DefaultAccountService } from '../src/services/account.service'
import { connectIntegrationDb, type IntegrationDb } from './support'

let it_db: IntegrationDb
let email: string | undefined

before(async () => {
  it_db = await connectIntegrationDb()
})

after(async () => {
  if (!it_db) return
  if (email) {
    const ids = it_db.admin.selectFrom('empleado').select('id').where('correo', '=', email)
    await it_db.admin.deleteFrom('token_cuenta').where('empleado_id', 'in', ids).execute()
    await it_db.admin.deleteFrom('usuario').where('empleado_id', 'in', ids).execute()
    await it_db.admin.deleteFrom('empleado').where('correo', '=', email).execute()
  }
  await it_db.close()
})

describe('dev-link', () => {
  it('prints tokens that activate the account and then reset its password', async () => {
    const service = new DefaultAccountService(
      new KyselyAccountRepository(it_db.app),
      { send: async () => {} },
      'http://localhost:5173',
      'integration-only-reset-code-secret-0123456789',
    )

    const activation = await createActivationLink(it_db.app)
    email = activation.email
    await service.activateAccount(activation.token, 'The first secure password 7')

    const reset = await createResetLink(it_db.app, activation.email)
    await service.resetPassword(reset.token, 'The second secure password 7')

    await assert.rejects(createResetLink(it_db.app, 'nadie@example.test'))
  })

  it('only accepts local databases', () => {
    assert.ok(isLocalDatabaseUrl('postgresql://u:p@127.0.0.1:54322/postgres'))
    assert.ok(!isLocalDatabaseUrl('postgresql://u:p@db.example.com:5432/postgres'))
    assert.ok(!isLocalDatabaseUrl('postgresql://u:p@localhost/postgres?host=db.example.com'))
  })
})
