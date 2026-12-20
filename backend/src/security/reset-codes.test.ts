import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createResetCode, hashResetCode } from './reset-codes'

test('reset codes are always six digits, keeping leading zeros', () => {
  for (let index = 0; index < 200; index += 1) assert.match(createResetCode(), /^\d{6}$/)
})

test('a code hash depends on the secret, the employee and the code', () => {
  const hash = hashResetCode('secret', 1, '123456')
  assert.match(hash, /^[0-9a-f]{64}$/)
  assert.equal(hashResetCode('secret', 1, '123456'), hash)
  assert.notEqual(hashResetCode('other', 1, '123456'), hash)
  assert.notEqual(hashResetCode('secret', 2, '123456'), hash)
  assert.notEqual(hashResetCode('secret', 1, '123457'), hash)
})
