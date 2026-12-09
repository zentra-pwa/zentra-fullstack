import { randomBytes, randomUUID } from 'node:crypto'
import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'
import type { DB, EstadoEmpleado, RolUsuario } from '../src/db-types'

// Defaults match the disposable `supabase start` stack (supabase/config.jsonc).
const ADMIN_URL =
  process.env.INTEGRATION_ADMIN_DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const APP_PASSWORD = 'integration-only-zentra-app'

function assertLocal(url: string): URL {
  const parsed = new URL(url)
  if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)) {
    throw new Error('Integration tests only run against a local database.')
  }
  return parsed
}

function createKysely(url: string): { db: Kysely<DB>; pool: Pool } {
  const pool = new Pool({ connectionString: url, max: 5 })
  return { db: new Kysely<DB>({ dialect: new PostgresDialect({ pool }) }), pool }
}

export interface IntegrationDb {
  /** Connects as zentra_app, like the production backend. */
  app: Kysely<DB>
  /** Connects as postgres; only for fixtures and assertions. */
  admin: Kysely<DB>
  close(): Promise<void>
}

export async function connectIntegrationDb(): Promise<IntegrationDb> {
  const adminUrl = assertLocal(ADMIN_URL)
  const admin = createKysely(adminUrl.toString())

  // The migrations create zentra_app without a password.
  await admin.pool.query(`ALTER ROLE zentra_app PASSWORD '${APP_PASSWORD}'`)

  const appUrl = new URL(adminUrl)
  appUrl.username = 'zentra_app'
  appUrl.password = APP_PASSWORD
  const app = createKysely(appUrl.toString())

  return {
    app: app.db,
    admin: admin.db,
    async close() {
      await app.db.destroy()
      await admin.db.destroy()
    },
  }
}

export interface TestEmployee {
  id: number
  email: string
}

interface EmployeeOptions {
  role?: RolUsuario
  /** `null` creates the employee without a usuario row (pending invitation). */
  account?: 'activated' | 'not-activated' | null
  state?: EstadoEmpleado
}

const createdEmployees = new Set<number>()

export async function createEmployee(
  admin: Kysely<DB>,
  options: EmployeeOptions = {},
): Promise<TestEmployee> {
  const { role = 'empleado', account = 'activated', state = 'activo' } = options
  const email = `it-${randomUUID()}@example.test`

  const employee = await admin
    .insertInto('empleado')
    .values({
      nombres: 'Integration',
      apellidos: 'Test',
      correo: email,
      documento_identidad: randomBytes(4).readUInt32BE(0).toString().padStart(11, '9'),
      cargo_id: 1,
      jornada_id: 1,
      fecha_ingreso: new Date('2023-01-09'),
      estado: state,
    })
    .returning('id')
    .executeTakeFirstOrThrow()

  createdEmployees.add(employee.id)

  if (account !== null) {
    await admin
      .insertInto('usuario')
      .values({
        empleado_id: employee.id,
        rol: role,
        password_hash: 'integration-only-not-a-real-hash',
        activado_en: account === 'activated' ? new Date() : null,
      })
      .execute()
  }

  return { id: employee.id, email }
}

export async function cleanupEmployees(admin: Kysely<DB>): Promise<void> {
  const ids = [...createdEmployees]
  createdEmployees.clear()
  if (ids.length === 0) return

  await admin.deleteFrom('sesion').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('token_cuenta').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('usuario').where('empleado_id', 'in', ids).execute()
  await admin.deleteFrom('empleado').where('id', 'in', ids).execute()
}

export function randomTokenHash(): Buffer {
  return randomBytes(32)
}
