import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveAppEnv } from './app-env'

test('APP_ENV defaults to local when it is not defined', () => {
  assert.deepEqual(resolveAppEnv(undefined), { appEnv: 'local', secureCookies: false })
})

test('only local keeps cookies without Secure', () => {
  assert.deepEqual(resolveAppEnv('local'), { appEnv: 'local', secureCookies: false })
  assert.deepEqual(resolveAppEnv('dev'), { appEnv: 'dev', secureCookies: true })
  assert.deepEqual(resolveAppEnv('production'), { appEnv: 'production', secureCookies: true })
})

for (const invalid of ['prod', 'development', 'Production', 'LOCAL', 'staging', '', ' dev']) {
  test(`APP_ENV=${JSON.stringify(invalid)} is rejected and lists the allowed values`, () => {
    assert.throws(
      () => resolveAppEnv(invalid),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes('APP_ENV') &&
        error.message.includes('local, dev, production'),
    )
  })
}
