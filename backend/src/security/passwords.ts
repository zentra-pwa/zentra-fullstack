import { randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'

const BCRYPT_ROUNDS = 12
const BCRYPT_HASH_PATTERN = /^\$2[ab]\$(0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/
let dummyHashPromise: Promise<string> | undefined

function getDummyHash(): Promise<string> {
  dummyHashPromise ??= bcrypt.hash(randomBytes(32).toString('base64'), BCRYPT_ROUNDS)
  return dummyHashPromise
}

export function isBcryptPasswordLengthValid(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') <= 72
}

export async function hashPassword(password: string): Promise<string> {
  if (!isBcryptPasswordLengthValid(password)) {
    throw new Error("Password exceeds bcrypt's 72-byte limit.")
  }

  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

export async function verifyPassword(
  password: string,
  passwordHash: string | null | undefined,
): Promise<boolean> {
  const hash = passwordHash && BCRYPT_HASH_PATTERN.test(passwordHash)
    ? passwordHash
    : await getDummyHash()
  const matches = await bcrypt.compare(password, hash)

  return Boolean(passwordHash && BCRYPT_HASH_PATTERN.test(passwordHash) && matches)
}
