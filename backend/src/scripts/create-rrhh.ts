// Crea la cuenta de RR. HH. que no puede salir de la invitación (la activación siempre crea rol "empleado").
// Nunca recibe ni guarda una contraseña: imprime un enlace para definirla en la pantalla de restablecer.
import { parseArgs } from 'node:util'
import { sql, type Kysely } from 'kysely'
import type { DB } from '../db-types'
import { KyselyAccountRepository } from '../repositories/account.repository'
import { emailSchema } from '../schemas/email.schema'
import { createAccountToken, hashAccountToken } from '../security/account-tokens'

/** No es un hash bcrypt: con esto no se puede iniciar sesión. */
const PENDING_PASSWORD = 'pending-password-reset'

export interface RrhhAccountInput {
  email: string
  /** Permite subir a RR. HH. una cuenta que ya existe con otro rol. */
  promote?: boolean
  /** Datos del empleado; solo hacen falta si el correo no está registrado. */
  nombres?: string
  apellidos?: string
  documento?: string
  cargoId?: number
  jornadaId?: number
}

export interface RrhhAccountResult {
  employeeId: number
  outcome: 'created' | 'promoted' | 'unchanged'
  /** Presente mientras la cuenta no tenga contraseña. */
  resetToken?: string
}

export async function createRrhhAccount(db: Kysely<DB>, input: RrhhAccountInput): Promise<RrhhAccountResult> {
  const email = emailSchema.parse(input.email)

  const account = await db.transaction().execute(async (trx) => {
    const audit = (accion: string, entidad: string, employeeId: number, values: Record<string, unknown>) => trx
      .insertInto('auditoria')
      .values({
        actor_id: null,
        accion,
        entidad,
        entidad_id: String(employeeId),
        origen: 'script_create_rrhh',
        valores_nuevos: JSON.stringify(values),
      })
      .execute()

    let employee = await trx
      .selectFrom('empleado')
      .select(['id', 'estado'])
      .where('correo', '=', email)
      .forUpdate()
      .executeTakeFirst()

    if (!employee) {
      const { nombres, apellidos, documento, cargoId, jornadaId } = input
      if (!nombres?.trim() || !apellidos?.trim() || !documento || !cargoId || !jornadaId) {
        const [cargos, jornadas] = await Promise.all([
          trx.selectFrom('cargo').select(['id', 'nombre_cargo as nombre']).orderBy('id').execute(),
          trx.selectFrom('jornada').select(['id', 'nombre']).orderBy('id').execute(),
        ])
        const list = (rows: { id: number; nombre: string }[]) =>
          rows.map((row) => `${row.id}=${row.nombre}`).join(', ') || 'ninguno'
        throw new Error(
          `No hay un empleado con ese correo. Para crearlo pasa --nombres, --apellidos, --documento, --cargo-id y --jornada-id.\nCargos: ${list(cargos)}\nJornadas: ${list(jornadas)}`,
        )
      }
      if (!/^\d{11}$/.test(documento)) throw new Error('--documento debe tener 11 dígitos, sin guiones.')

      employee = await trx
        .insertInto('empleado')
        .values({
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: email,
          documento_identidad: documento,
          cargo_id: cargoId,
          jornada_id: jornadaId,
          fecha_ingreso: sql<Date>`current_date`,
          estado: 'activo',
        })
        .returning(['id', 'estado'])
        .executeTakeFirstOrThrow()
      await audit('crear', 'empleado', employee.id, { correo: email, cargo_id: cargoId, jornada_id: jornadaId })
    }

    if (employee.estado !== 'activo') throw new Error('El empleado no está activo.')

    const user = await trx
      .selectFrom('usuario')
      .select(['rol', 'password_hash'])
      .where('empleado_id', '=', employee.id)
      .forUpdate()
      .executeTakeFirst()

    if (!user) {
      await trx
        .insertInto('usuario')
        .values({ empleado_id: employee.id, rol: 'rrhh', password_hash: PENDING_PASSWORD, activado_en: sql<Date>`now()` })
        .execute()
      await audit('crear', 'usuario', employee.id, { rol: 'rrhh' })
      return { employeeId: employee.id, outcome: 'created' as const, needsPassword: true }
    }

    const needsPassword = user.password_hash === PENDING_PASSWORD
    if (user.rol === 'rrhh') return { employeeId: employee.id, outcome: 'unchanged' as const, needsPassword }

    if (!input.promote) {
      throw new Error(`Esa cuenta ya existe con rol "${user.rol}". Repite con --promote para darle rol rrhh.`)
    }
    await trx.updateTable('usuario').set({ rol: 'rrhh' }).where('empleado_id', '=', employee.id).execute()
    await audit('actualizar', 'usuario', employee.id, { rol: 'rrhh' })
    return { employeeId: employee.id, outcome: 'promoted' as const, needsPassword }
  })

  const { needsPassword, ...result } = account
  if (!needsPassword) return result

  const resetToken = createAccountToken()
  const recipient = await new KyselyAccountRepository(db)
    .issuePasswordResetToken(email, hashAccountToken(resetToken))
  if (!recipient) throw new Error('No se pudo generar el enlace para la contraseña.')
  return { ...result, resetToken }
}

function parseId(value: string | undefined): number | undefined {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : undefined
}

async function main(): Promise<void> {
  // Solo al ejecutarlo: importar este módulo no debe cargar backend/.env.
  await import('dotenv/config')
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      nombres: { type: 'string' },
      apellidos: { type: 'string' },
      documento: { type: 'string' },
      'cargo-id': { type: 'string' },
      'jornada-id': { type: 'string' },
      promote: { type: 'boolean' },
      'confirm-remote': { type: 'boolean' },
    },
  })
  if (!values.email) throw new Error('Falta --email.')
  const frontendOrigin = process.env.FRONTEND_ORIGIN
  if (!frontendOrigin) throw new Error('Falta la variable FRONTEND_ORIGIN.')

  const { db, pool } = await import('../db')
  try {
    // Evita escribir en una base remota por tener su DATABASE_URL en el .env.
    const url = new URL(process.env.DATABASE_URL!)
    const host = url.searchParams.get('host') ?? url.hostname
    console.log(`Base de datos: ${host}${url.pathname}`)
    if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) && !values['confirm-remote']) {
      throw new Error('La base de datos no es local. Si es la que quieres, repite con --confirm-remote.')
    }

    const result = await createRrhhAccount(db, {
      email: values.email,
      nombres: values.nombres,
      apellidos: values.apellidos,
      documento: values.documento,
      cargoId: parseId(values['cargo-id']),
      jornadaId: parseId(values['jornada-id']),
      promote: values.promote,
    })

    const messages = {
      created: 'Cuenta de RR. HH. creada',
      promoted: 'Cuenta subida a rol rrhh',
      unchanged: 'La cuenta ya era de RR. HH.',
    }
    console.log(`${messages[result.outcome]} (empleado ${result.employeeId}).`)
    console.log(`Acceso al backoffice (solo desde computadora): ${new URL('/backoffice/login', frontendOrigin)}`)
    if (result.resetToken) {
      const link = new URL('/reset-password', frontendOrigin)
      link.searchParams.set('token', result.resetToken)
      console.log(`Define la contraseña en este enlace (de un solo uso, no lo compartas):\n${link}`)
    }
  } finally {
    await pool.end()
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
