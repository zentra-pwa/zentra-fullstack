import { createHash, randomBytes } from 'node:crypto'

const REFRESH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function createRefreshToken(): string {
  return randomBytes(32).toString('base64url')
}

export function isRefreshTokenFormatValid(token: string): boolean {
  return REFRESH_TOKEN_PATTERN.test(token)
}

export function hashRefreshToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest()
}
