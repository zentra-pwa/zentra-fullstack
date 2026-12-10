import type {
  ActiveSession,
  AuthenticatedUser,
  AuthRepository,
  SessionsService,
} from '../auth/auth.types'
import { SESSION_INACTIVITY_LIMITS_MS } from '../auth/policy'

export class DefaultSessionsService implements SessionsService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(user: AuthenticatedUser): Promise<Array<ActiveSession & { current: boolean }>> {
    const sessions = await this.repository.listSessions(
      user.employeeId,
      this.now(),
      SESSION_INACTIVITY_LIMITS_MS[user.role],
    )

    return sessions.map((session) => ({
      ...session,
      current: session.id === user.sessionId,
    }))
  }

  async revoke(user: AuthenticatedUser, sessionId: string): Promise<void> {
    await this.repository.revokeOwnedSession(user.employeeId, sessionId, this.now())
  }
}
