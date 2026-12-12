import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'dotenv'
import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'
import type { DB, EstadoEmpleado, RolUsuario } from '../src/db-types'

// Defaults match the disposable `supabase start` stack (supabase/config.jsonc).
const ADMIN_URL =
  process.env.INTEGRATION_ADMIN_DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const FALLBACK_APP_PASSWORD = 'integration-only-zentra-app'

// Reuses the developer's PASSWORD_ROLE_DB so the local role keeps the same password after a run.
// Only that key is read from backend/.env: loading its DATABASE_URL would point at a remote database.
function resolveAppPassword(): string {
  if (process.env.PASSWORD_ROLE_DB) return process.env.PASSWORD_ROLE_DB
  const envFile = path.resolve(__dirname, '..', '.env')
  if (existsSync(envFile)) {
    const fromFile = parse(readFileSync(envFile)).PASSWORD_ROLE_DB
    if (fromFile) return fromFile
  }
  return FALLBACK_APP_PASSWORD
}

const APP_PASSWORD = resolveAppPassword()

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]']

function assertLocal(name: string, url: string): URL {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(`${name} is not a valid URL. Integration tests aborted before touching any database.`)
  }
  // pg lets ?host= override the authority, so every possible target must be local.
  const targets = [
    parsed.hostname,
    parsed.searchParams.get('host') ?? '',
    parsed.searchParams.get('hostaddr') ?? '',
  ].filter((target) => target !== '')
  if (targets.length === 0 || !targets.every((target) => LOCAL_HOSTS.includes(target))) {
    throw new Error(
      `${name} points to a non-local host. Integration tests create and delete data and only run against the local Supabase stack. Aborted before touching any database.`,
    )
  }
  return parsed
}

async function assertSeeded(admin: Kysely<DB>): Promise<void> {
  const [cargo, jornada] = await Promise.all([
    admin.selectFrom('cargo').select('id').where('id', '=', 1).executeTakeFirst(),
    admin.selectFrom('jornada').select('id').where('id', '=', 1).executeTakeFirst(),
  ])
  const missing = [!cargo && 'cargo id 1', !jornada && 'jornada id 1'].filter(Boolean)
  if (missing.length > 0) {
    throw new Error(
      `Missing seed data: ${missing.join(', ')}. Check supabase/seed.sql and that db.seed.enabled is true in supabase/config.jsonc (run "supabase db reset").`,
    )
  }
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
  // Every configured URL must be local before any connection is opened.
  if (process.env.DATABASE_URL) assertLocal('DATABASE_URL', process.env.DATABASE_URL)
  const adminUrl = assertLocal('INTEGRATION_ADMIN_DATABASE_URL', ADMIN_URL)
  const admin = createKysely(adminUrl.toString())

  try {
    await assertSeeded(admin.db)
  } catch (error) {
    await admin.db.destroy()
    throw error
  }

  // The migrations create zentra_app without a password.
  const { rows } = await admin.pool.query<{ statement: string }>(
    "SELECT format('ALTER ROLE zentra_app PASSWORD %L', $1::text) AS statement",
    [APP_PASSWORD],
  )
  await admin.pool.query(rows[0].statement)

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
