import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveAppEnv } from './app-env'

test('APP_ENV defaults to local, and only local keeps cookies without Secure', () => {
  assert.deepEqual(resolveAppEnv(undefined), { appEnv: 'local', secureCookies: false })
  assert.deepEqual(resolveAppEnv('local'), { appEnv: 'local', secureCookies: false })
  assert.deepEqual(resolveAppEnv('dev'), { appEnv: 'dev', secureCookies: true })
  assert.deepEqual(resolveAppEnv('production'), { appEnv: 'production', secureCookies: true })
})

test('any other APP_ENV is rejected and lists the allowed values', () => {
  for (const invalid of ['prod', 'development', 'Production', 'LOCAL', 'staging', '', ' dev']) {
    assert.throws(() => resolveAppEnv(invalid), /APP_ENV.*local, dev, production/s, JSON.stringify(invalid))
  }
})
