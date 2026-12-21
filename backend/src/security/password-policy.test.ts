import assert from 'node:assert/strict'
import test from 'node:test'
import { isNewPasswordValid } from './password-policy'

const CASES: [string, boolean][] = [
  ['Caballo-Verde-7', true],
  ['Mi perro come 3 veces', true],
  ['Caballo-7ab', false], // 11 caracteres
  ['caballo-verde-7', false], // sin mayúscula
  ['Caballo-Verde-x', false], // sin número
  ['012345678910', false],
  ['A12345678901', false],
  ['Aaaaaaaaaaa1', false],
  ['Abcdefghijk1', false],
  ['Qwerty123456', false],
  ['Password1234', false],
  ['Contraseña2026', false],
  ['ZentraZentra1', false],
  [`Caballo-7${'x'.repeat(64)}`, false], // 73 bytes
]

test('política de contraseñas nuevas', () => {
  for (const [password, expected] of CASES) {
    assert.equal(isNewPasswordValid(password), expected, password)
  }
})
