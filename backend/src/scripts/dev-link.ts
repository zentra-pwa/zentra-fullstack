// Solo para probar en local las pantallas de cuenta sin enviar correos:
//   dev-link.ts activate              crea un empleado de prueba e imprime su enlace de activación
//   dev-link.ts reset --email <correo> imprime un enlace de restablecimiento
// No carga backend/.env y se niega a tocar una base que no sea local.
import { randomBytes, randomInt } from 'node:crypto'
import { parseArgs } from 'node:util'
import { Kysely, PostgresDialect, sql } from 'kysely'
import { Pool } from 'pg'
import type { DB } from '../db-types'
import { KyselyAccountRepository } from '../repositories/account.repository'
import { emailSchema } from '../schemas/email.schema'
import { createAccountToken, hashAccountToken } from '../security/account-tokens'

const LOCAL_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]']

export function isLocalDatabaseUrl(value: string): boolean {
  const url = new URL(value)
  // pg deja que ?host= sustituya al de la URL: todos los destinos deben ser locales.
  return [url.hostname, url.searchParams.get('host'), url.searchParams.get('hostaddr')]
    .every((host) => !host || LOCAL_HOSTS.includes(host))
}

export async function createActivationLink(db: Kysely<DB>): Promise<{ email: string; token: string }> {
  const email = `prueba-${randomBytes(4).toString('hex')}@example.test`
  const [cargo, jornada] = await Promise.all([
    db.selectFrom('cargo').select('id').orderBy('id').executeTakeFirstOrThrow(),
    db.selectFrom('jornada').select('id').orderBy('id').executeTakeFirstOrThrow(),
  ])
  const employee = await db
    .insertInto('empleado')
    .values({
      nombres: 'Empleado',
      apellidos: 'De Prueba',
      correo: email,
      documento_identidad: String(randomInt(10_000_000_000, 100_000_000_000)),
      cargo_id: cargo.id,
      jornada_id: jornada.id,
      fecha_ingreso: sql<Date>`current_date`,
      estado: 'activo',
    })
    .returning('id')
    .executeTakeFirstOrThrow()

  const token = createAccountToken()
  const recipient = await new KyselyAccountRepository(db)
    .issueActivationToken(employee.id, hashAccountToken(token))
  if (!recipient) throw new Error('No se pudo generar el enlace de activación.')
  return { email, token }
}

export async function createResetLink(db: Kysely<DB>, email: string): Promise<{ email: string; token: string }> {
  const normalized = emailSchema.parse(email)
  const token = createAccountToken()
  const recipient = await new KyselyAccountRepository(db)
    .issuePasswordResetToken(normalized, hashAccountToken(token))
  if (!recipient) throw new Error('No hay una cuenta activada con ese correo.')
  return { email: normalized, token }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    options: { email: { type: 'string' } },
    allowPositionals: true,
  })
  const [mode] = positionals
  if (mode !== 'activate' && !(mode === 'reset' && values.email)) {
    throw new Error('Uso: dev-link.ts activate | dev-link.ts reset --email <correo>')
  }

  const databaseUrl = process.env.DATABASE_URL ?? LOCAL_URL
  if (!isLocalDatabaseUrl(databaseUrl)) throw new Error('Este script solo funciona contra una base local.')

  const db = new Kysely<DB>({ dialect: new PostgresDialect({ pool: new Pool({ connectionString: databaseUrl }) }) })
  try {
    const { email, token } = mode === 'activate'
      ? await createActivationLink(db)
      : await createResetLink(db, values.email!)
    const link = new URL(mode === 'activate' ? '/activate-account' : '/reset-password',
      process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173')
    link.searchParams.set('token', token)
    console.log(`Correo: ${email}\n${link}`)
  } finally {
    await db.destroy()
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
