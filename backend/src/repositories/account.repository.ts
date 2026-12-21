import { timingSafeEqual } from 'node:crypto'
import { sql, type Kysely, type Transaction } from 'kysely'
import type { AccountRepository, AccountTokenRecipient, PasswordAccount, ResetCodeCandidate } from '../auth/account.types'
import { RESET_CODE_MAX_ATTEMPTS, RESET_CODES_PER_HOUR } from '../auth/policy'
import type { DB } from '../db-types'

function employeeName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim()
}

function toPasswordAccount(
  row: { passwordHash: string; nombres: string; apellidos: string; correo: string },
): PasswordAccount {
  return {
    passwordHash: row.passwordHash,
    employeeEmail: row.correo,
    employeeName: employeeName(row.nombres, row.apellidos),
  }
}

/** Cuenta activada de un empleado activo, con la fila bloqueada hasta el final de la transacción. */
function findResettableAccount(trx: Transaction<DB>, email: string) {
  return trx
    .selectFrom('usuario as u')
    .innerJoin('empleado as e', 'e.id', 'u.empleado_id')
    .select(['u.empleado_id as employeeId', 'e.nombres', 'e.apellidos', 'e.correo'])
    .where('e.correo', '=', email)
    .where('u.activado_en', 'is not', null)
    .where('e.estado', '=', 'activo')
    .forUpdate()
    .executeTakeFirst()
}

/** Anula los enlaces y códigos pendientes y guarda el nuevo. */
async function replaceResetToken(trx: Transaction<DB>, employeeId: number, tokenHash: string): Promise<void> {
  const organization = await trx
    .selectFrom('organizacion')
    .select('vigencia_token_restablecimiento_minutos')
    .where('id', '=', 1)
    .forShare()
    .executeTakeFirst()

  if (!organization || organization.vigencia_token_restablecimiento_minutos < 1) {
    throw new Error('Password reset token lifetime is not configured.')
  }

  await trx
    .updateTable('token_cuenta')
    .set({ usado_en: sql<Date>`now()` })
    .where('empleado_id', '=', employeeId)
    .where('proposito', '=', 'restablecimiento')
    .where('usado_en', 'is', null)
    .execute()

  await trx
    .insertInto('token_cuenta')
    .values({
      empleado_id: employeeId,
      proposito: 'restablecimiento',
      token_hash: tokenHash,
      vence_en: sql<Date>`now() + make_interval(mins => ${organization.vigencia_token_restablecimiento_minutos})`,
    })
    .executeTakeFirstOrThrow()
}

export class KyselyAccountRepository implements AccountRepository {
  constructor(private readonly db: Kysely<DB>) {}

  async hasUsableActivationToken(tokenHash: string): Promise<boolean> {
    const token = await this.db
      .selectFrom('token_cuenta as t')
      .innerJoin('empleado as e', 'e.id', 't.empleado_id')
      .select('t.id')
      .where('t.token_hash', '=', tokenHash)
      .where('t.proposito', '=', 'activacion')
      .where('t.usado_en', 'is', null)
      .where(sql<boolean>`t.vence_en > now()`)
      .where('e.estado', '=', 'activo')
      .executeTakeFirst()

    return Boolean(token)
  }

  async issueActivationToken(
    employeeId: number,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined> {
    return this.db.transaction().execute(async (trx) => {
      const employee = await trx
        .selectFrom('empleado')
        .select(['id', 'nombres', 'apellidos', 'correo', 'estado'])
        .where('id', '=', employeeId)
        .forUpdate()
        .executeTakeFirst()

      if (!employee || employee.estado !== 'activo') return undefined

      const account = await trx
        .selectFrom('usuario')
        .select('empleado_id')
        .where('empleado_id', '=', employeeId)
        .executeTakeFirst()

      if (account) return undefined

      const organization = await trx
        .selectFrom('organizacion')
        .select('vigencia_token_activacion_horas')
        .where('id', '=', 1)
        .forShare()
        .executeTakeFirst()

      if (!organization || organization.vigencia_token_activacion_horas < 1) {
        throw new Error('Activation token lifetime is not configured.')
      }

      await trx
        .updateTable('token_cuenta')
        .set({ usado_en: sql<Date>`now()` })
        .where('empleado_id', '=', employeeId)
        .where('proposito', '=', 'activacion')
        .where('usado_en', 'is', null)
        .execute()

      await trx
        .insertInto('token_cuenta')
        .values({
          empleado_id: employeeId,
          proposito: 'activacion',
          token_hash: tokenHash,
          vence_en: sql<Date>`now() + make_interval(hours => ${organization.vigencia_token_activacion_horas})`,
        })
        .executeTakeFirstOrThrow()

      return {
        employeeEmail: employee.correo,
        employeeName: employeeName(employee.nombres, employee.apellidos),
      }
    })
  }

  async completeActivation(tokenHash: string, passwordHash: string): Promise<boolean> {
    return this.db.transaction().execute(async (trx) => {
      const token = await trx
        .selectFrom('token_cuenta as t')
        .innerJoin('empleado as e', 'e.id', 't.empleado_id')
        .select(['t.id as tokenId', 't.empleado_id as employeeId', 'e.estado as employeeState'])
        .where('t.token_hash', '=', tokenHash)
        .where('t.proposito', '=', 'activacion')
        .where('t.usado_en', 'is', null)
        .where(sql<boolean>`t.vence_en > now()`)
        .forUpdate()
        .executeTakeFirst()

      if (!token || token.employeeState !== 'activo') return false

      const existingAccount = await trx
        .selectFrom('usuario')
        .select('empleado_id')
        .where('empleado_id', '=', token.employeeId)
        .executeTakeFirst()

      if (existingAccount) {
        await trx
          .updateTable('token_cuenta')
          .set({ usado_en: sql<Date>`now()` })
          .where('id', '=', token.tokenId)
          .execute()
        return false
      }

      await trx
        .insertInto('usuario')
        .values({
          empleado_id: token.employeeId,
          rol: 'empleado',
          password_hash: passwordHash,
          activado_en: sql<Date>`now()`,
        })
        .executeTakeFirstOrThrow()

      await trx
        .updateTable('token_cuenta')
        .set({ usado_en: sql<Date>`now()` })
        .where('id', '=', token.tokenId)
        .execute()

      return true
    })
  }

  async issuePasswordResetToken(
    email: string,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined> {
    return this.db.transaction().execute(async (trx) => {
      const account = await findResettableAccount(trx, email)
      if (!account) return undefined

      await replaceResetToken(trx, account.employeeId, tokenHash)

      return {
        employeeEmail: account.correo,
        employeeName: employeeName(account.nombres, account.apellidos),
      }
    })
  }

  async issuePasswordResetCode(
    email: string,
    createCandidate: (employeeId: number) => ResetCodeCandidate,
  ): Promise<(AccountTokenRecipient & { code: string }) | undefined> {
    return this.db.transaction().execute(async (trx) => {
      const account = await findResettableAccount(trx, email)
      if (!account) return undefined

      // La fila de la cuenta está bloqueada: dos pedidos a la vez no se saltan el tope.
      const { total } = await trx
        .selectFrom('token_cuenta')
        .select((eb) => eb.fn.countAll<string>().as('total'))
        .where('empleado_id', '=', account.employeeId)
        .where('proposito', '=', 'restablecimiento')
        .where(sql<boolean>`creado_en > now() - interval '1 hour'`)
        .executeTakeFirstOrThrow()

      if (Number(total) >= RESET_CODES_PER_HOUR) return undefined

      // token_hash es único: un número ya usado antes por esta cuenta se descarta.
      let candidate = createCandidate(account.employeeId)
      while (await trx
        .selectFrom('token_cuenta')
        .select('id')
        .where('token_hash', '=', candidate.hash)
        .executeTakeFirst()) {
        candidate = createCandidate(account.employeeId)
      }

      await replaceResetToken(trx, account.employeeId, candidate.hash)

      return {
        employeeEmail: account.correo,
        employeeName: employeeName(account.nombres, account.apellidos),
        code: candidate.code,
      }
    })
  }

  async redeemPasswordResetCode(
    email: string,
    hashCode: (employeeId: number) => string,
    newTokenHash: string,
  ): Promise<boolean> {
    return this.db.transaction().execute(async (trx) => {
      const token = await trx
        .selectFrom('token_cuenta as t')
        .innerJoin('usuario as u', 'u.empleado_id', 't.empleado_id')
        .innerJoin('empleado as e', 'e.id', 't.empleado_id')
        .select(['t.id', 't.empleado_id as employeeId', 't.token_hash as tokenHash', 't.intentos_fallidos as attempts'])
        .where('e.correo', '=', email)
        .where('e.estado', '=', 'activo')
        .where('u.activado_en', 'is not', null)
        .where('t.proposito', '=', 'restablecimiento')
        .where('t.usado_en', 'is', null)
        .where(sql<boolean>`t.vence_en > now()`)
        .orderBy('t.id', 'desc')
        .limit(1)
        .forUpdate()
        .executeTakeFirst()

      if (!token) return false

      const expected = Buffer.from(token.tokenHash)
      const received = Buffer.from(hashCode(token.employeeId))
      const matches = expected.length === received.length && timingSafeEqual(expected, received)

      // Se devuelve false sin lanzar: el intento fallido tiene que quedar guardado.
      const attempts = token.attempts + 1
      await trx
        .updateTable('token_cuenta')
        .set(matches
          ? { token_hash: newTokenHash }
          : {
              intentos_fallidos: attempts,
              ...(attempts >= RESET_CODE_MAX_ATTEMPTS && { usado_en: sql<Date>`now()` }),
            })
        .where('id', '=', token.id)
        .execute()

      return matches
    })
  }

  async getPasswordAccountForResetToken(tokenHash: string): Promise<PasswordAccount | undefined> {
    const token = await this.db
      .selectFrom('token_cuenta as t')
      .innerJoin('usuario as u', 'u.empleado_id', 't.empleado_id')
      .innerJoin('empleado as e', 'e.id', 't.empleado_id')
      .select(['u.password_hash as passwordHash', 'e.nombres', 'e.apellidos', 'e.correo'])
      .where('t.token_hash', '=', tokenHash)
      .where('t.proposito', '=', 'restablecimiento')
      .where('t.usado_en', 'is', null)
      .where(sql<boolean>`t.vence_en > now()`)
      .where('u.activado_en', 'is not', null)
      .where('e.estado', '=', 'activo')
      .executeTakeFirst()

    return token && toPasswordAccount(token)
  }

  async completePasswordReset(tokenHash: string, passwordHash: string): Promise<boolean> {
    return this.db.transaction().execute(async (trx) => {
      const token = await trx
        .selectFrom('token_cuenta as t')
        .innerJoin('usuario as u', 'u.empleado_id', 't.empleado_id')
        .innerJoin('empleado as e', 'e.id', 't.empleado_id')
        .select(['t.id as tokenId', 't.empleado_id as employeeId', 'e.estado as employeeState'])
        .where('t.token_hash', '=', tokenHash)
        .where('t.proposito', '=', 'restablecimiento')
        .where('t.usado_en', 'is', null)
        .where(sql<boolean>`t.vence_en > now()`)
        .where('u.activado_en', 'is not', null)
        .forUpdate()
        .executeTakeFirst()

      if (!token || token.employeeState !== 'activo') return false

      await trx
        .updateTable('usuario')
        .set({
          password_hash: passwordHash,
          intentos_fallidos: 0,
          bloqueado_hasta: null,
        })
        .where('empleado_id', '=', token.employeeId)
        .executeTakeFirstOrThrow()

      await trx
        .updateTable('sesion')
        .set({
          revocada_en: sql<Date>`GREATEST(creada_en, now())`,
          motivo_revocacion: 'password_change',
        })
        .where('empleado_id', '=', token.employeeId)
        .where('revocada_en', 'is', null)
        .execute()

      await trx
        .updateTable('token_cuenta')
        .set({ usado_en: sql<Date>`now()` })
        .where('id', '=', token.tokenId)
        .execute()

      return true
    })
  }

  async getPasswordAccount(employeeId: number): Promise<PasswordAccount | undefined> {
    const account = await this.db
      .selectFrom('usuario as u')
      .innerJoin('empleado as e', 'e.id', 'u.empleado_id')
      .select(['u.password_hash as passwordHash', 'e.nombres', 'e.apellidos', 'e.correo'])
      .where('u.empleado_id', '=', employeeId)
      .where('u.activado_en', 'is not', null)
      .where('e.estado', '=', 'activo')
      .executeTakeFirst()

    return account && toPasswordAccount(account)
  }

  async changePassword(
    employeeId: number,
    sessionId: string,
    currentPasswordHash: string,
    newPasswordHash: string,
  ): Promise<boolean> {
    return this.db.transaction().execute(async (trx) => {
      const updated = await trx
        .updateTable('usuario')
        .set({
          password_hash: newPasswordHash,
          intentos_fallidos: 0,
          bloqueado_hasta: null,
        })
        .where('empleado_id', '=', employeeId)
        .where('password_hash', '=', currentPasswordHash)
        .executeTakeFirst()

      if (updated.numUpdatedRows === 0n) return false

      await trx
        .updateTable('sesion')
        .set({
          revocada_en: sql<Date>`GREATEST(creada_en, now())`,
          motivo_revocacion: 'password_change',
        })
        .where('empleado_id', '=', employeeId)
        .where('id', '!=', sessionId)
        .where('revocada_en', 'is', null)
        .execute()

      // Un enlace de restablecimiento pedido antes del cambio ya no debe servir.
      await trx
        .updateTable('token_cuenta')
        .set({ usado_en: sql<Date>`now()` })
        .where('empleado_id', '=', employeeId)
        .where('proposito', '=', 'restablecimiento')
        .where('usado_en', 'is', null)
        .execute()

      return true
    })
  }
}
