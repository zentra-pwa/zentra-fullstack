import { parse, serialize } from 'cookie'
import { SESSION_ABSOLUTE_TTL_SECONDS } from '../auth/policy'

export const REFRESH_COOKIE_NAME = 'zentra_refresh'
export const REFRESH_COOKIE_PATH = '/api/auth'
export { SESSION_ABSOLUTE_TTL_SECONDS }

export function readRefreshCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined
  return parse(cookieHeader)[REFRESH_COOKIE_NAME]
}

export function serializeRefreshCookie(
  token: string,
  secure: boolean,
  maxAgeSeconds = SESSION_ABSOLUTE_TTL_SECONDS,
): string {
  return serialize(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
    path: REFRESH_COOKIE_PATH,
    sameSite: 'strict',
    secure,
  })
}

export function serializeClearedRefreshCookie(secure: boolean): string {
  return serialize(REFRESH_COOKIE_NAME, '', {
    expires: new Date(0),
    httpOnly: true,
    maxAge: 0,
    path: REFRESH_COOKIE_PATH,
    sameSite: 'strict',
    secure,
  })
}
