import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import type { Kysely } from 'kysely'
import type { EmailSender, OutgoingEmail } from '../src/email/resend-email'
import type { DB } from '../src/db-types'
import type { PlannedEmployee } from '../src/employees/employee-import.types'
import { build, makeCedula, validRow } from '../src/employees/test-support'
import { KyselyAccountRepository } from '../src/repositories/account.repository'
import { KyselyAuthRepository } from '../src/repositories/auth.repository'
import { KyselyEmployeeImportRepository } from '../src/repositories/employee-import.repository'
import { DefaultAccountService } from '../src/services/account.service'
import { DefaultAuthService } from '../src/services/auth.service'
import { DefaultEmployeeImportService } from '../src/services/employee-import.service'
import { connectIntegrationDb, type IntegrationDb } from './support'

// Empleado de RR. HH. del seed: auditoria.actor_id referencia a empleado y auditoria no se puede borrar.
const RRHH_ACTOR_ID = 3
const PREFIX = 'it-import-'
const RUN = randomUUID().slice(0, 8)
// Base aleatoria para que las cédulas de cada ejecución no choquen con restos de otra.
const CEDULA_SEED = Math.floor(Math.random() * 100_000_000)

let it_db: IntegrationDb
let repo: KyselyEmployeeImportRepository

before(async () => {
  it_db = await connectIntegrationDb()
  repo = new KyselyEmployeeImportRepository(it_db.app)
})

after(async () => {
  if (!it_db) return
  await cleanupImported(it_db.admin)
  await it_db.close()
})

async function cleanupImported(admin: Kysely<DB>): Promise<void> {
  const ids = (await admin.selectFrom('empleado').select('id').where('correo', 'like', `${PREFIX}%`).execute()).map((r) => r.id)
  if (ids.length === 0) return
  await admin.deleteFrom('sesion').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('token_cuenta').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('usuario').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('saldo_vacaciones').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('empleado').where('id', 'in', ids).execute()
}

const email = (n: number) => `${PREFIX}${RUN}-${n}@example.test`

function planned(n: number, overrides: { saldo?: PlannedEmployee['saldo'] } = {}): PlannedEmployee {
  return {
    row: {
      rowNumber: n + 1, nombres: 'Importado', apellidos: `Prueba ${n}`, correo: email(n),
      documentoIdentidad: makeCedula(CEDULA_SEED + n),
      departamento: 'x', cargo: 'x', fechaIngreso: '2024-01-15', jornada: null, remoto: false, ubicacion: null,
      telefono: '+1 809 555 0101', direccion: 'Calle 1', fechaNacimiento: '1990-04-15', diasDisfrutados: 0,
    },
    cargoId: 1, jornadaId: 1, ubicacionId: 1,
    saldo: overrides.saldo === undefined
      ? { periodoInicio: '2026-01-15', diasCorrespondientes: 14, diasDisfrutados: 2 }
      : overrides.saldo,
  }
}

async function countByPrefix(): Promise<number> {
  const rows = await it_db.admin.selectFrom('empleado').select('id').where('correo', 'like', `${PREFIX}${RUN}-%`).execute()
  return rows.length
}

describe('KyselyEmployeeImportRepository con PostgreSQL real', () => {
  it('loadCatalogs devuelve los catálogos y la escala como zentra_app', async () => {
    const catalogs = await repo.loadCatalogs()
    assert.ok(catalogs.cargos.length > 0)
    assert.ok(catalogs.jornadas.some((j) => j.id === 1))
    assert.ok(catalogs.escala.some((e) => e.mesesDesde === 12 && e.dias === 14))
    assert.ok(catalogs.escala.some((e) => e.mesesDesde === 60 && e.dias === 18))
    assert.equal(catalogs.zonaHoraria, 'America/Santo_Domingo')
  })

  it('findExisting usa UNA consulta con 500 filas y encuentra correos y cédulas existentes', async () => {
    await repo.insertImport([planned(900)], RRHH_ACTOR_ID)

    let queries = 0
    const counted = it_db.app.withPlugin({
      transformQuery: (args) => { queries++; return args.node },
      transformResult: async (args) => args.result,
    })
    const countedRepo = new KyselyEmployeeImportRepository(counted)

    const correos = [email(900), ...Array.from({ length: 499 }, (_, i) => `${PREFIX}${RUN}-nuevo-${i}@example.test`)]
    const documentos = [planned(900).row.documentoIdentidad, ...Array.from({ length: 499 }, (_, i) => makeCedula(5_000_000 + i))]
    const existing = await countedRepo.findExisting(correos, documentos)

    assert.equal(queries, 1)
    assert.ok(existing.correos.has(email(900)))
    assert.ok(existing.documentos.has(planned(900).row.documentoIdentidad))
    assert.equal(existing.correos.size, 1)
  })

  it('insertImport guarda empleado, saldo y auditoría sin datos sensibles, con estado activo', async () => {
    const [created] = await repo.insertImport([planned(1)], RRHH_ACTOR_ID)

    const employee = await it_db.admin.selectFrom('empleado').selectAll().where('id', '=', created.id).executeTakeFirstOrThrow()
    assert.equal(employee.estado, 'activo')
    assert.equal(employee.remoto, false)
    assert.equal(employee.correo, email(1))

    const balance = await it_db.admin.selectFrom('saldo_vacaciones').selectAll().where('empleado_id', '=', created.id).executeTakeFirstOrThrow()
    assert.equal(balance.dias_correspondientes, 14)
    assert.equal(balance.dias_disfrutados, 2)
    assert.equal(balance.dias_reservados, 0)

    const audit = await it_db.admin.selectFrom('auditoria').selectAll()
      .where('entidad', '=', 'empleado').where('entidad_id', '=', String(created.id)).execute()
    assert.equal(audit.length, 1)
    assert.equal(audit[0].accion, 'crear')
    assert.equal(audit[0].origen, 'importacion_excel')
    assert.equal(audit[0].actor_id, RRHH_ACTOR_ID)
    const serialized = JSON.stringify(audit[0].valores_nuevos)
    for (const sensitive of [employee.documento_identidad, '+1 809 555 0101', 'Calle 1', '1990-04-15']) {
      assert.equal(serialized.includes(sensitive), false, `no debe guardar ${sensitive}`)
    }
  })

  it('un empleado remoto sin ubicación y sin saldo se inserta; sin saldo no crea fila de saldo', async () => {
    const remote = planned(2, { saldo: null })
    remote.ubicacionId = null
    remote.row.remoto = true
    const [created] = await repo.insertImport([remote], RRHH_ACTOR_ID)

    const employee = await it_db.admin.selectFrom('empleado').select(['remoto', 'ubicacion_id']).where('id', '=', created.id).executeTakeFirstOrThrow()
    assert.deepEqual(employee, { remoto: true, ubicacion_id: null })
    const balances = await it_db.admin.selectFrom('saldo_vacaciones').select('id').where('empleado_id', '=', created.id).execute()
    assert.equal(balances.length, 0)
  })

  it('es atómico: un choque de unicidad en la última fila no deja ningún empleado, saldo ni auditoría', async () => {
    const auditCount = async () =>
      (await it_db.admin.selectFrom('auditoria').select('id').where('origen', '=', 'importacion_excel').execute()).length
    const balanceCount = async () => (await it_db.admin.selectFrom('saldo_vacaciones').select('id').execute()).length
    const [employees, audits, balances] = [await countByPrefix(), await auditCount(), await balanceCount()]

    const clash = planned(3003)
    clash.row.correo = email(1) // ya existe
    await assert.rejects(repo.insertImport([planned(3001), planned(3002), clash], RRHH_ACTOR_ID), { code: '23505' })

    assert.equal(await countByPrefix(), employees)
    assert.equal(await auditCount(), audits)
    assert.equal(await balanceCount(), balances)
  })

  it('500 empleados usan un número constante de consultas y terminan en tiempo razonable', async () => {
    let queries = 0
    const counted = it_db.app.withPlugin({
      transformQuery: (args) => { queries++; return args.node },
      transformResult: async (args) => args.result,
    })
    const batch = Array.from({ length: 500 }, (_, i) => planned(10_000 + i))

    const started = Date.now()
    const created = await new KyselyEmployeeImportRepository(counted).insertImport(batch, RRHH_ACTOR_ID)
    const elapsed = Date.now() - started

    assert.equal(created.length, 500)
    assert.equal(queries, 3, 'empleado, saldo y auditoría')
    assert.ok(elapsed < 3000, `tardó ${elapsed} ms`)
  })

  it('zentra_app no puede modificar ni borrar la auditoría', async () => {
    await assert.rejects(it_db.app.updateTable('auditoria').set({ accion: 'x' }).where('origen', '=', 'importacion_excel').execute())
    await assert.rejects(it_db.app.deleteFrom('auditoria').where('origen', '=', 'importacion_excel').execute())
  })

  it('el saldo respeta UNIQUE (empleado_id, periodo_inicio)', async () => {
    const [created] = await repo.insertImport([planned(4)], RRHH_ACTOR_ID)
    await assert.rejects(
      it_db.admin.insertInto('saldo_vacaciones').values({
        empleado_id: created.id, periodo_inicio: '2026-01-15', dias_correspondientes: 14,
      }).execute(),
      { code: '23505' },
    )
  })
})

class CapturingSender implements EmailSender {
  sent: OutgoingEmail[] = []
  async send(message: OutgoingEmail): Promise<void> { this.sent.push(message) }
}

describe('cadena completa: importar → invitar → activar → login', () => {
  it('un empleado importado puede activar su cuenta y entrar con rol empleado', async () => {
    const catalog = await repo.loadCatalogs()
    const cargo = catalog.cargos.find((c) => c.id === 1)!
    const jornada = catalog.jornadas.find((j) => j.id === 1)!
    const ubicacion = catalog.ubicaciones[0]

    const correo = `${PREFIX}${RUN}-cadena@example.test`
    const file = await build([{
      ...validRow(777_001),
      correo,
      documento_identidad: makeCedula(777_001),
      departamento: cargo.departamento,
      cargo: cargo.nombre,
      jornada: jornada.nombre,
      ubicacion: ubicacion.nombre,
    }])

    const importer = new DefaultEmployeeImportService(repo)
    const validation = await importer.validate(file)
    assert.equal(validation.listo, true, JSON.stringify(validation))
    const before = await countByPrefix()
    const result = await importer.confirm(file, RRHH_ACTOR_ID)
    assert.equal(result.kind, 'created')
    assert.equal(await countByPrefix(), before + 1)
    if (result.kind !== 'created') return

    // Reintentar el mismo archivo ya no crea nada: el correo y la cédula existen.
    const again = await importer.confirm(file, RRHH_ACTOR_ID)
    assert.equal(again.kind, 'invalid')

    const sender = new CapturingSender()
    const accounts = new DefaultAccountService(new KyselyAccountRepository(it_db.app), sender, 'https://frontend.example.com', 'integration-only-reset-code-secret-0123456789')
    await accounts.inviteEmployee(result.creados[0].id)

    const link = sender.sent[0].text.split('\n').find((line) => line.startsWith('Activar cuenta: '))
    assert.ok(link)
    const token = new URL(link.slice('Activar cuenta: '.length)).searchParams.get('token')!

    const password = 'Una contraseña muy segura 123'
    await accounts.activateAccount(token, password)

    const auth = new DefaultAuthService(new KyselyAuthRepository(it_db.app), 'x'.repeat(32))
    const session = await auth.login(correo, password, 'empleado')
    assert.equal(session.role, 'empleado')
    assert.equal(session.employeeId, result.creados[0].id)

    // Una segunda invitación ya no procede: la cuenta está activada.
    await assert.rejects(accounts.inviteEmployee(result.creados[0].id), { status: 404 })
  })
})
