import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { sql } from 'kysely'
import type { OutgoingEmail } from '../src/email/resend-email'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { verifyPassword } from '../src/security/passwords'
import { DefaultAccountService } from '../src/services/account.service'
import { cleanupEmployees, connectIntegrationDb, createEmployee, type IntegrationDb, type TestEmployee } from './support'

const NEW_PASSWORD = 'A brand new secure password 7'
const invalid = { code: 'invalid_reset_code' }

let it_db: IntegrationDb
let service: DefaultAccountService
const sent: OutgoingEmail[] = []

before(async () => {
  it_db = await connectIntegrationDb()
  service = new DefaultAccountService(
    new KyselyAccountRepository(it_db.app),
    { send: async (email) => { sent.push(email) } },
    'http://localhost:5173',
    'integration-only-reset-code-secret-0123456789',
  )
})

after(async () => {
  if (!it_db) return
  await cleanupEmployees(it_db.admin)
  await it_db.close()
})

/** Pide un código y lo lee del correo, como haría la persona. */
async function requestCode(employee: TestEmployee): Promise<string> {
  const before = sent.length
  await service.requestPasswordReset(employee.email)
  assert.equal(sent.length, before + 1)
  return /Código de verificación: (\d{6})/.exec(sent[before].text)![1]
}

const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')

const rows = (employee: TestEmployee) => it_db.admin
  .selectFrom('token_cuenta')
  .select(['token_hash', 'intentos_fallidos', 'usado_en'])
  .where('empleado_id', '=', employee.id)
  .orderBy('id')
  .execute()

describe('password reset codes', () => {
  it('stores no plain code, and the right one yields a token that changes the password once', async () => {
    const employee = await createEmployee(it_db.admin)
    const code = await requestCode(employee)
    assert.doesNotMatch((await rows(employee))[0].token_hash, new RegExp(`^${code}$`))

    const token = await service.verifyResetCode(employee.email, code)
    await assert.rejects(service.verifyResetCode(employee.email, code), invalid)

    await service.resetPassword(token, NEW_PASSWORD)
    await assert.rejects(service.resetPassword(token, `${NEW_PASSWORD} again`))

    const account = await it_db.admin.selectFrom('usuario').select('password_hash')
      .where('empleado_id', '=', employee.id).executeTakeFirstOrThrow()
    assert.ok(await verifyPassword(NEW_PASSWORD, account.password_hash))
  })

  it('counts wrong attempts and voids the code on the fifth', async () => {
    const employee = await createEmployee(it_db.admin)
    const code = await requestCode(employee)

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await assert.rejects(service.verifyResetCode(employee.email, wrong(code)), invalid)
      assert.equal((await rows(employee))[0].intentos_fallidos, attempt)
    }

    assert.ok((await rows(employee))[0].usado_en)
    await assert.rejects(service.verifyResetCode(employee.email, code), invalid)
  })

  it('counts attempts that arrive at the same time', async () => {
    const employee = await createEmployee(it_db.admin)
    const code = await requestCode(employee)

    await Promise.allSettled(Array.from({ length: 4 }, () => service.verifyResetCode(employee.email, wrong(code))))

    assert.equal((await rows(employee))[0].intentos_fallidos, 4)
  })

  it('rejects an expired code and a code replaced by a newer one', async () => {
    const employee = await createEmployee(it_db.admin)
    const first = await requestCode(employee)
    const second = await requestCode(employee)

    if (first !== second) await assert.rejects(service.verifyResetCode(employee.email, first), invalid)
    await it_db.admin.updateTable('token_cuenta')
      .set({ creado_en: sql<Date>`now() - interval '30 minutes'`, vence_en: sql<Date>`now() - interval '1 minute'` })
      .where('empleado_id', '=', employee.id).execute()
    await assert.rejects(service.verifyResetCode(employee.email, second), invalid)
  })

  it('stops sending after five codes in an hour and keeps the last one valid', async () => {
    const employee = await createEmployee(it_db.admin)
    let code = ''
    for (let request = 0; request < 5; request += 1) code = await requestCode(employee)

    const before = sent.length
    await service.requestPasswordReset(employee.email)

    assert.equal(sent.length, before)
    assert.ok(await service.verifyResetCode(employee.email, code))
  })

  it('gives the same error for an unknown or not activated account', async () => {
    const pending = await createEmployee(it_db.admin, { account: 'not-activated' })

    await assert.rejects(service.verifyResetCode('nadie@example.test', '123456'), invalid)
    await assert.rejects(service.verifyResetCode(pending.email, '123456'), invalid)
  })
})
