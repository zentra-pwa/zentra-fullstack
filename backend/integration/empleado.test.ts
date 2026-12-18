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

describe('empleado.remoto', () => {
  it('zentra_app inserta un empleado remoto sin ubicación y rechaza uno remoto con ubicación', async () => {
    const base = await createEmployee(it_db.admin, { account: null })
    const row = await it_db.admin
      .selectFrom('empleado')
      .select(['cargo_id', 'jornada_id', 'fecha_ingreso'])
      .where('id', '=', base.id)
      .executeTakeFirstOrThrow()
    const values = (n: string, ubicacion_id: number | null) => ({
      nombres: 'Remoto',
      apellidos: 'Test',
      correo: `it-remoto-${n}@example.test`,
      documento_identidad: n.padStart(11, '8'),
      cargo_id: row.cargo_id,
      jornada_id: row.jornada_id,
      fecha_ingreso: row.fecha_ingreso,
      estado: 'activo' as const,
      remoto: true,
      ubicacion_id,
    })

    const ok = await it_db.app.insertInto('empleado').values(values('1', null)).returning('id').executeTakeFirstOrThrow()
    await it_db.admin.deleteFrom('empleado').where('id', '=', ok.id).execute()
    await assert.rejects(it_db.app.insertInto('empleado').values(values('2', 1)).execute(), { code: '23514' })
  })
})
