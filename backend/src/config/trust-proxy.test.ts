import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import express from 'express'
import { resolveTrustProxy, type TrustProxySetting } from './trust-proxy'

async function clientIp(setting: TrustProxySetting, forwardedFor?: string): Promise<string> {
  const app = express()
  app.set('trust proxy', setting)
  app.get('/ip', (req, res) => { res.send(req.ip) })

  const server = app.listen(0)
  await once(server, 'listening')
  try {
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const headers: Record<string, string> = forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}
    return await (await fetch(`http://127.0.0.1:${address.port}/ip`, { headers })).text()
  } finally {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
}

const render = resolveTrustProxy(undefined)
const CLIENT = '64.32.78.246'

// Cadenas reales medidas en zentra-backend-dev (2026-12-18).
test('via the frontend rewrite the client IP is found behind Cloudflare and Render hops', async () => {
  const chain = `${CLIENT}, 104.22.24.222, 104.22.24.222, 10.27.53.5, 10.31.95.117`
  assert.equal(await clientIp(render, chain), CLIENT)
})

test('via the frontend rewrite a spoofed leading entry is ignored', async () => {
  const chain = `6.6.6.6,${CLIENT}, 104.23.248.157, 104.23.248.157, 10.27.158.111, 10.26.165.223`
  assert.equal(await clientIp(render, chain), CLIENT)
})

test('hitting the backend URL directly, a spoofed leading entry is ignored too', async () => {
  const chain = `6.6.6.6,${CLIENT}, 172.71.195.32, 10.24.22.229`
  assert.equal(await clientIp(render, chain), CLIENT)
})

test('an IPv6 client behind Cloudflare is found', async () => {
  assert.equal(await clientIp(render, '2001:db8::7, 2606:4700::1, 10.0.0.2'), '2001:db8::7')
})

test('without X-Forwarded-For the socket address is used', async () => {
  assert.match(await clientIp(render), /127\.0\.0\.1/)
})

test('TRUST_PROXY=none ignores X-Forwarded-For', async () => {
  assert.match(await clientIp(resolveTrustProxy('none'), `${CLIENT}, 10.0.0.1`), /127\.0\.0\.1/)
})

test('TRUST_PROXY defaults to render and rejects unknown values', () => {
  assert.deepEqual(resolveTrustProxy('render'), render)
  assert.equal(resolveTrustProxy('none'), false)
  for (const invalid of ['1', 'true', 'Render', ' render', 'cloudflare']) {
    assert.throws(() => resolveTrustProxy(invalid), /TRUST_PROXY/)
  }
})
