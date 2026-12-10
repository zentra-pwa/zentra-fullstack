import { createHash, randomBytes } from 'node:crypto'

const ACCOUNT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function createAccountToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashAccountToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function isAccountTokenFormatValid(token: string): boolean {
  return ACCOUNT_TOKEN_PATTERN.test(token)
}
