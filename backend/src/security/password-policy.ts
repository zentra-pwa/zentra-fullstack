import { isBcryptPasswordLengthValid } from './passwords'

// El frontend repite estas reglas en modules/auth/set-password/password-policy.ts:
// un cambio aquí va también allí.
export const MIN_PASSWORD_LENGTH = 12

const COMMON_WORDS = [
  'password', 'contraseña', 'contrasena', 'qwerty', 'zentra', 'admin', 'bienvenido', 'welcome',
]
const SEQUENCES = [
  '01234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm',
].flatMap((sequence) => [sequence, [...sequence].reverse().join('')])

/** Longitud del tramo repetido o en secuencia que empieza en `start`. */
function predictableRun(text: string, start: number): number {
  let repeated = 1
  while (text[start + repeated] === text[start]) repeated++

  let sequential = 1
  while (
    start + sequential < text.length &&
    SEQUENCES.some((sequence) => sequence.includes(text.slice(start, start + sequential + 1)))
  ) sequential++

  return Math.max(repeated, sequential)
}

/** Contraseña que, sin palabras comunes, años, repeticiones ni secuencias, se queda casi vacía. */
export function isObviousPassword(password: string): boolean {
  let text = password.toLowerCase()
  for (const word of COMMON_WORDS) text = text.replaceAll(word, ' ')
  text = text.replace(/(19|20)\d\d/g, ' ')

  let remaining = 0
  for (let index = 0; index < text.length;) {
    const run = predictableRun(text, index)
    if (run >= 3) {
      index += run
      continue
    }
    if (text[index] !== ' ') remaining++
    index++
  }

  return remaining < 4
}

export function isNewPasswordValid(password: string): boolean {
  return [...password].length >= MIN_PASSWORD_LENGTH &&
    isBcryptPasswordLengthValid(password) &&
    /\p{Lu}/u.test(password) &&
    /\d/.test(password) &&
    !isObviousPassword(password)
}
