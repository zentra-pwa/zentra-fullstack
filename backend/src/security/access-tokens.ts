import jwt, {
  JsonWebTokenError,
  NotBeforeError,
  TokenExpiredError,
  type JwtPayload,
} from 'jsonwebtoken'
import { z } from 'zod'
import { ACCESS_TOKEN_TTL_SECONDS } from '../auth/policy'

const TOKEN_ISSUER = 'zentra-api'
const TOKEN_AUDIENCE = 'zentra-pwa'
const sessionIdSchema = z.string().uuid()

export function getAccessTokenSecret(): string {
  const secret = process.env.ACCESS_TOKEN_SECRET

  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('ACCESS_TOKEN_SECRET must contain at least 32 bytes.')
  }

  return secret
}

export function signAccessToken(
  employeeId: number,
  sessionId: string,
  secret = getAccessTokenSecret(),
): string {
  return jwt.sign(
    { sid: sessionId },
    secret,
    {
      algorithm: 'HS256',
      audience: TOKEN_AUDIENCE,
      expiresIn: `${ACCESS_TOKEN_TTL_SECONDS}s`,
      issuer: TOKEN_ISSUER,
      subject: String(employeeId),
    },
  )
}

export function verifyAccessToken(
  token: string,
  secret = getAccessTokenSecret(),
): { employeeId: number; sessionId: string } | undefined {
  let payload: string | JwtPayload

  try {
    payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      audience: TOKEN_AUDIENCE,
      issuer: TOKEN_ISSUER,
    })
  } catch (error) {
    if (
      error instanceof JsonWebTokenError
      || error instanceof NotBeforeError
      || error instanceof TokenExpiredError
    ) {
      return undefined
    }

    throw error
  }

  if (typeof payload === 'string') return undefined

  const employeeId = Number(payload.sub)
  const sessionId = sessionIdSchema.safeParse(payload.sid)

  if (!Number.isSafeInteger(employeeId) || employeeId <= 0 || !sessionId.success) {
    return undefined
  }

  return { employeeId, sessionId: sessionId.data }
}
