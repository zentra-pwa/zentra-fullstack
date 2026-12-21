import { sql, type Kysely, type Transaction } from 'kysely'
import type {
  DB,
  MotivoRevocacionSesion,
  PortalSesion,
  RolUsuario,
} from '../db-types'
import type {
  ActiveSession,
  AuthRepository,
  LoginAccount,
  RefreshResult,
  SessionValidationResult,
} from '../auth/auth.types'
import {
  LOGIN_LOCKOUT_DURATION_MS,
  LOGIN_MAX_FAILED_ATTEMPTS,
} from '../auth/policy'

interface SessionRow {
  sessionId: string
  employeeId: number
  role: RolUsuario
  employeeState: string
  createdAt: Date
  lastActivityAt: Date
  expiresAt: Date
  revokedAt: Date | null
  rotatedAt: Date | null
}

async function revokeSession(
  trx: Transaction<DB>,
  sessionId: string,
  now: Date,
  reason: MotivoRevocacionSesion,
): Promise<void> {
  await trx
    .updateTable('sesion')
    .set({ revocada_en: now, motivo_revocacion: reason })
    .where('id', '=', sessionId)
    .where('revocada_en', 'is', null)
    .execute()
}

function isInactive(row: SessionRow, now: Date, inactivityLimitsMs: Record<RolUsuario, number>): boolean {
  const limit = inactivityLimitsMs[row.role]
  return now.getTime() - row.lastActivityAt.getTime() >= limit
}

function inactivityExpiresAt(
  row: SessionRow,
  inactivityLimitsMs: Record<RolUsuario, number>,
): Date {
  return new Date(row.lastActivityAt.getTime() + inactivityLimitsMs[row.role])
}

export class KyselyAuthRepository implements AuthRepository {
  constructor(private readonly db: Kysely<DB>) {}

  async findAccountByEmail(email: string): Promise<LoginAccount | undefined> {
    const account = await this.db
      .selectFrom('usuario as u')
      .innerJoin('empleado as e', 'e.id', 'u.empleado_id')
      .select([
        'u.empleado_id as employeeId',
        'u.rol as role',
        'u.password_hash as passwordHash',
        'u.activado_en as activatedAt',
        'u.intentos_fallidos as failedAttempts',
        'u.bloqueado_hasta as blockedUntil',
        'e.estado as employeeState',
      ])
      .where('e.correo', '=', email)
      .executeTakeFirst()

    return account
  }

  async recordFailedAttempt(employeeId: number, now: Date): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const account = await trx
        .selectFrom('usuario')
        .select(['intentos_fallidos', 'bloqueado_hasta'])
        .where('empleado_id', '=', employeeId)
        .forUpdate()
        .executeTakeFirst()

      if (!account) return

      const blockedUntil = account.bloqueado_hasta
      if (blockedUntil && blockedUntil.getTime() > now.getTime()) return

      const attempts = blockedUntil ? 1 : account.intentos_fallidos + 1
      const nextBlockedUntil = attempts >= LOGIN_MAX_FAILED_ATTEMPTS
        ? new Date(now.getTime() + LOGIN_LOCKOUT_DURATION_MS)
        : null

      await trx
        .updateTable('usuario')
        .set({
          bloqueado_hasta: nextBlockedUntil,
          intentos_fallidos: attempts,
        })
        .where('empleado_id', '=', employeeId)
        .execute()
    })
  }

  async resetFailedAttempts(employeeId: number, now: Date): Promise<void> {
    await this.db
      .updateTable('usuario')
      .set({
        bloqueado_hasta: null,
        intentos_fallidos: 0,
        ultimo_acceso: now,
      })
      .where('empleado_id', '=', employeeId)
      .execute()
  }

  async createSession(employeeId: number, refreshTokenHash: Buffer, portal: PortalSesion): Promise<{
    sessionId: string
    expiresAt: Date
  } | undefined> {
    return this.db.transaction().execute(async (trx) => {
      const account = await trx
        .selectFrom('usuario as u')
        .innerJoin('empleado as e', 'e.id', 'u.empleado_id')
        .select(['u.activado_en as activatedAt', 'e.estado as employeeState'])
        .where('u.empleado_id', '=', employeeId)
        .forUpdate()
        .executeTakeFirst()

      if (!account || account.activatedAt === null || account.employeeState !== 'activo') {
        return undefined
      }

      const session = await trx
        .insertInto('sesion')
        .values({ empleado_id: employeeId, portal })
        .returning(['id', 'expira_absoluta_en'])
        .executeTakeFirstOrThrow()

      await trx
        .insertInto('sesion_refresh_token')
        .values({
          sesion_id: session.id,
          token_hash: refreshTokenHash,
        })
        .execute()

      return {
        sessionId: session.id,
        expiresAt: session.expira_absoluta_en,
      }
    })
  }

  async rotateRefreshToken(
    refreshTokenHash: Buffer,
    nextRefreshTokenHash: Buffer,
    now: Date,
    inactivityLimitsMs: Record<RolUsuario, number>,
  ): Promise<RefreshResult> {
    return this.db.transaction().execute(async (trx) => {
      const row = await trx
        .selectFrom('sesion_refresh_token as rt')
        .innerJoin('sesion as s', 's.id', 'rt.sesion_id')
        .innerJoin('usuario as u', 'u.empleado_id', 's.empleado_id')
        .innerJoin('empleado as e', 'e.id', 's.empleado_id')
        .select([
          's.id as sessionId',
          's.empleado_id as employeeId',
          's.creada_en as createdAt',
          's.ultima_actividad_en as lastActivityAt',
          's.expira_absoluta_en as expiresAt',
          's.revocada_en as revokedAt',
          'rt.rotado_en as rotatedAt',
          's.portal as portal',
          'u.rol as role',
          'e.estado as employeeState',
        ])
        .where('rt.token_hash', '=', refreshTokenHash)
        .forUpdate()
        .executeTakeFirst()

      if (!row) return { kind: 'rejected' }

      const sessionRow = { ...row, sessionId: row.sessionId } satisfies SessionRow

      if (row.rotatedAt) {
        await revokeSession(trx, row.sessionId, now, 'refresh_reuse')
        return { kind: 'rejected' }
      }

      if (row.revokedAt) return { kind: 'rejected' }

      if (row.employeeState !== 'activo') {
        await revokeSession(trx, row.sessionId, now, 'employee_deactivated')
        return { kind: 'rejected' }
      }

      if (row.expiresAt.getTime() <= now.getTime()) {
        await revokeSession(trx, row.sessionId, row.expiresAt, 'absolute_timeout')
        return { kind: 'rejected' }
      }

      if (isInactive(sessionRow, now, inactivityLimitsMs)) {
        await revokeSession(
          trx,
          row.sessionId,
          inactivityExpiresAt(sessionRow, inactivityLimitsMs),
          'inactivity_timeout',
        )
        return { kind: 'rejected' }
      }

      await trx
        .updateTable('sesion_refresh_token')
        .set({ rotado_en: sql<Date>`GREATEST(emitido_en, ${now})` })
        .where('token_hash', '=', refreshTokenHash)
        .where('rotado_en', 'is', null)
        .executeTakeFirstOrThrow()

      await trx
        .insertInto('sesion_refresh_token')
        .values({
          sesion_id: row.sessionId,
          token_hash: nextRefreshTokenHash,
        })
        .execute()

      await trx
        .updateTable('sesion')
        .set({ ultima_actividad_en: sql<Date>`GREATEST(ultima_actividad_en, ${now})` })
        .where('id', '=', row.sessionId)
        .where('revocada_en', 'is', null)
        .execute()

      return {
        kind: 'rotated',
        credentials: {
          employeeId: row.employeeId,
          role: row.role,
          sessionId: row.sessionId,
          portal: row.portal,
          expiresAt: row.expiresAt,
        },
      }
    })
  }

  async logoutByRefreshToken(refreshTokenHash: Buffer, now: Date): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const token = await trx
        .selectFrom('sesion_refresh_token')
        .select('sesion_id')
        .where('token_hash', '=', refreshTokenHash)
        .forUpdate()
        .executeTakeFirst()

      if (!token) return

      await revokeSession(trx, token.sesion_id, now, 'logout')
    })
  }

  async validateAndTouchSession(
    sessionId: string,
    now: Date,
    inactivityLimitsMs: Record<RolUsuario, number>,
  ): Promise<SessionValidationResult> {
    return this.db.transaction().execute(async (trx) => {
      const row = await trx
        .selectFrom('sesion as s')
        .innerJoin('usuario as u', 'u.empleado_id', 's.empleado_id')
        .innerJoin('empleado as e', 'e.id', 's.empleado_id')
        .select([
          's.id as sessionId',
          's.empleado_id as employeeId',
          's.creada_en as createdAt',
          's.ultima_actividad_en as lastActivityAt',
          's.expira_absoluta_en as expiresAt',
          's.revocada_en as revokedAt',
          's.portal as portal',
          'u.rol as role',
          'e.estado as employeeState',
        ])
        .where('s.id', '=', sessionId)
        .forUpdate()
        .executeTakeFirst()

      if (!row || row.revokedAt) return { kind: 'rejected' }

      const sessionRow = { ...row, rotatedAt: null } satisfies SessionRow

      if (row.employeeState !== 'activo') {
        await revokeSession(trx, sessionId, now, 'employee_deactivated')
        return { kind: 'rejected' }
      }

      if (row.expiresAt.getTime() <= now.getTime()) {
        await revokeSession(trx, sessionId, row.expiresAt, 'absolute_timeout')
        return { kind: 'rejected' }
      }

      if (isInactive(sessionRow, now, inactivityLimitsMs)) {
        await revokeSession(
          trx,
          sessionId,
          inactivityExpiresAt(sessionRow, inactivityLimitsMs),
          'inactivity_timeout',
        )
        return { kind: 'rejected' }
      }

      await trx
        .updateTable('sesion')
        .set({ ultima_actividad_en: sql<Date>`GREATEST(ultima_actividad_en, ${now})` })
        .where('id', '=', sessionId)
        .where('revocada_en', 'is', null)
        .execute()

      return {
        kind: 'active',
        user: {
          employeeId: row.employeeId,
          role: row.role,
          sessionId,
          portal: row.portal,
        },
      }
    })
  }

  async listSessions(
    employeeId: number,
    now: Date,
    inactivityLimitMs: number,
  ): Promise<ActiveSession[]> {
    const inactivityCutoff = new Date(now.getTime() - inactivityLimitMs)
    const rows = await this.db
      .selectFrom('sesion')
      .select([
        'id',
        'creada_en as createdAt',
        'ultima_actividad_en as lastActivityAt',
        'expira_absoluta_en as expiresAt',
      ])
      .where('empleado_id', '=', employeeId)
      .where('revocada_en', 'is', null)
      .where('expira_absoluta_en', '>', now)
      .where('ultima_actividad_en', '>', inactivityCutoff)
      .orderBy('ultima_actividad_en', 'desc')
      .execute()

    return rows
  }

  async revokeOwnedSession(
    employeeId: number,
    sessionId: string,
    now: Date,
  ): Promise<void> {
    await this.db
      .updateTable('sesion')
      .set({ revocada_en: now, motivo_revocacion: 'logout' })
      .where('id', '=', sessionId)
      .where('empleado_id', '=', employeeId)
      .where('revocada_en', 'is', null)
      .execute()
  }

  async revokeSessionsForEmployee(
    employeeId: number,
    reason: Extract<
      MotivoRevocacionSesion,
      'password_change' | 'employee_deactivated' | 'role_changed'
    >,
    now: Date,
  ): Promise<void> {
    await this.db
      .updateTable('sesion')
      .set({ revocada_en: now, motivo_revocacion: reason })
      .where('empleado_id', '=', employeeId)
      .where('revocada_en', 'is', null)
      .execute()
  }
}
