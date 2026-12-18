import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveTrustProxyHops } from './trust-proxy'

test('TRUST_PROXY_HOPS defaults to 0 when it is not defined or empty', () => {
  assert.equal(resolveTrustProxyHops(undefined), 0)
  assert.equal(resolveTrustProxyHops(''), 0)
})

test('TRUST_PROXY_HOPS accepts 0 to 5', () => {
  assert.equal(resolveTrustProxyHops('0'), 0)
  assert.equal(resolveTrustProxyHops('1'), 1)
  assert.equal(resolveTrustProxyHops('5'), 5)
})

for (const invalid of ['6', '-1', '1.5', 'true', ' 1', '10', 'abc']) {
  test(`TRUST_PROXY_HOPS=${JSON.stringify(invalid)} is rejected`, () => {
    assert.throws(() => resolveTrustProxyHops(invalid), /TRUST_PROXY_HOPS/)
  })
}
