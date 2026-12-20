import type { PortalSesion } from '../db-types'
import { HttpError } from '../errors/http-error'
import type { AuthRepository, SessionCredentials } from '../auth/auth.types'
import { signAccessToken } from '../security/access-tokens'
import { hashRefreshToken, isRefreshTokenFormatValid, createRefreshToken } from '../security/refresh-tokens'
import { verifyPassword } from '../security/passwords'
import { SESSION_INACTIVITY_LIMITS_MS } from '../auth/policy'

const INVALID_CREDENTIALS = new HttpError(401, 'invalid_credentials', 'Credenciales inválidas.')
const SESSION_UNAVAILABLE = new HttpError(401, 'session_unavailable', 'La sesión ya no es válida.')

export class DefaultAuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly accessTokenSecret: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async login(
    email: string,
    password: string,
    portal: PortalSesion,
  ): Promise<SessionCredentials & { accessToken: string }> {
    const account = await this.repository.findAccountByEmail(email)
    const passwordMatches = await verifyPassword(password, account?.passwordHash)
    const now = this.now()

    if (
      !account
      || account.activatedAt === null
      || account.employeeState !== 'activo'
      || !passwordMatches
      // El backoffice responde igual que una contraseña errónea, para no revelar quién es RR. HH.
      || (portal === 'backoffice' && account.role !== 'rrhh')
      || (account.blockedUntil !== null && account.blockedUntil.getTime() > now.getTime())
    ) {
      if (account && account.employeeState === 'activo' && !passwordMatches) {
        await this.repository.recordFailedAttempt(account.employeeId, now)
      }
      throw INVALID_CREDENTIALS
    }

    await this.repository.resetFailedAttempts(account.employeeId, now)

    const refreshToken = createRefreshToken()
    const session = await this.repository.createSession(
      account.employeeId,
      hashRefreshToken(refreshToken),
      portal,
    )

    if (!session) throw INVALID_CREDENTIALS

    return {
      accessToken: signAccessToken(
        account.employeeId,
        session.sessionId,
        this.accessTokenSecret,
      ),
      employeeId: account.employeeId,
      expiresAt: session.expiresAt,
      refreshToken,
      role: account.role,
      portal,
      sessionId: session.sessionId,
    }
  }

  async refresh(refreshToken: string): Promise<SessionCredentials & { accessToken: string }> {
    if (!isRefreshTokenFormatValid(refreshToken)) throw SESSION_UNAVAILABLE

    const nextRefreshToken = createRefreshToken()
    const result = await this.repository.rotateRefreshToken(
      hashRefreshToken(refreshToken),
      hashRefreshToken(nextRefreshToken),
      this.now(),
      SESSION_INACTIVITY_LIMITS_MS,
    )

    if (result.kind !== 'rotated') throw SESSION_UNAVAILABLE

    return {
      ...result.credentials,
      accessToken: signAccessToken(
        result.credentials.employeeId,
        result.credentials.sessionId,
        this.accessTokenSecret,
      ),
      refreshToken: nextRefreshToken,
    }
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken || !isRefreshTokenFormatValid(refreshToken)) return

    await this.repository.logoutByRefreshToken(hashRefreshToken(refreshToken), this.now())
  }
}
