import type { MotivoRevocacionSesion, PortalSesion, RolUsuario } from '../db-types'

export interface AuthenticatedUser {
  employeeId: number
  role: RolUsuario
  sessionId: string
  portal: PortalSesion
}

export interface LoginAccount {
  employeeId: number
  role: RolUsuario
  passwordHash: string
  activatedAt: Date | null
  failedAttempts: number
  blockedUntil: Date | null
  employeeState: string
}

export interface SessionCredentials {
  employeeId: number
  role: RolUsuario
  sessionId: string
  portal: PortalSesion
  refreshToken: string
  expiresAt: Date
}

export interface ActiveSession {
  id: string
  createdAt: Date
  lastActivityAt: Date
  expiresAt: Date
}

export type RefreshResult =
  | { kind: 'rotated'; credentials: Omit<SessionCredentials, 'refreshToken'> }
  | { kind: 'rejected' }

export type SessionValidationResult =
  | { kind: 'active'; user: AuthenticatedUser }
  | { kind: 'rejected' }

export interface AuthRepository {
  findAccountByEmail(email: string): Promise<LoginAccount | undefined>
  recordFailedAttempt(employeeId: number, now: Date): Promise<void>
  resetFailedAttempts(employeeId: number, now: Date): Promise<void>
  createSession(employeeId: number, refreshTokenHash: Buffer, portal: PortalSesion): Promise<{
    sessionId: string
    expiresAt: Date
  } | undefined>
  rotateRefreshToken(
    refreshTokenHash: Buffer,
    nextRefreshTokenHash: Buffer,
    now: Date,
    inactivityLimitsMs: Record<RolUsuario, number>,
  ): Promise<RefreshResult>
  logoutByRefreshToken(refreshTokenHash: Buffer, now: Date): Promise<void>
  validateAndTouchSession(
    sessionId: string,
    now: Date,
    inactivityLimitsMs: Record<RolUsuario, number>,
  ): Promise<SessionValidationResult>
  listSessions(
    employeeId: number,
    now: Date,
    inactivityLimitMs: number,
  ): Promise<ActiveSession[]>
  revokeOwnedSession(
    employeeId: number,
    sessionId: string,
    now: Date,
  ): Promise<void>
  revokeSessionsForEmployee(
    employeeId: number,
    reason: Extract<
      MotivoRevocacionSesion,
      'password_change' | 'employee_deactivated' | 'role_changed'
    >,
    now: Date,
  ): Promise<void>
}

export interface AuthService {
  login(email: string, password: string, portal: PortalSesion): Promise<SessionCredentials & { accessToken: string }>
  refresh(refreshToken: string): Promise<SessionCredentials & { accessToken: string }>
  logout(refreshToken: string | undefined): Promise<void>
}

export interface SessionsService {
  list(user: AuthenticatedUser): Promise<Array<ActiveSession & { current: boolean }>>
  revoke(user: AuthenticatedUser, sessionId: string): Promise<void>
}
