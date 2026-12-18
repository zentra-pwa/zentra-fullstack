import assert from 'node:assert/strict'
import test from 'node:test'
import { emailSchema } from './email.schema'

test('emailSchema normaliza mayúsculas y espacios', () => {
  assert.equal(emailSchema.parse('  Juan@Empresa.COM '), 'juan@empresa.com')
})

test('emailSchema rechaza correos inválidos', () => {
  assert.equal(emailSchema.safeParse('sin-arroba').success, false)
  assert.equal(emailSchema.safeParse('').success, false)
  assert.equal(emailSchema.safeParse('a b@x.com').success, false)
})

test('emailSchema respeta el máximo de 254 caracteres', () => {
  const ok = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(57)}.com`
  assert.equal(ok.length, 254)
  assert.equal(emailSchema.safeParse(ok).success, true)
  assert.equal(emailSchema.safeParse(`a${ok}`).success, false)
})

test('login y olvido de contraseña entregan el correo normalizado', async () => {
  const { loginSchema } = await import('./auth.schemas')
  const { requestPasswordResetSchema } = await import('./account.schemas')

  assert.equal(loginSchema.parse({ email: '  EMPLOYEE@Example.COM ', password: 'x' }).email, 'employee@example.com')
  assert.equal(requestPasswordResetSchema.parse({ email: ' USER@Example.COM ' }).email, 'user@example.com')
})
