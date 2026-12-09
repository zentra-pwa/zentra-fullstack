import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createResendEmailSenderFromEnv,
  EmailDeliveryError,
} from './resend-email'

test('Resend sender reads only its API key and sender address from environment', async () => {
  let requestUrl = ''
  let requestInit: RequestInit | undefined
  const sender = createResendEmailSenderFromEnv(
    {
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'onboarding@resend.dev',
      UNRELATED_SETTING: 'ignored',
    },
    async (input, init) => {
      requestUrl = String(input)
      requestInit = init
      return new Response(JSON.stringify({ id: 'email-id' }), { status: 200 })
    },
  )

  await sender.send({
    to: 'owner@example.com',
    subject: 'Test',
    html: '<p>Hello</p>',
    text: 'Hello',
  })

  assert.equal(requestUrl, 'https://api.resend.com/emails')
  assert.equal(requestInit?.method, 'POST')
  assert.equal(new Headers(requestInit?.headers).get('authorization'), 'Bearer re_test_key')
  assert.deepEqual(JSON.parse(String(requestInit?.body)), {
    to: 'owner@example.com',
    from: 'onboarding@resend.dev',
    subject: 'Test',
    html: '<p>Hello</p>',
    text: 'Hello',
  })
})

test('Resend sender surfaces provider rejection without exposing response content', async () => {
  const sender = createResendEmailSenderFromEnv(
    { RESEND_API_KEY: 're_test_key', EMAIL_FROM: 'onboarding@resend.dev' },
    async () => new Response('private provider response', { status: 403 }),
  )

  await assert.rejects(sender.send({
    to: 'owner@example.com',
    subject: 'Test',
    html: '<p>Hello</p>',
    text: 'Hello',
  }), (error: unknown) => {
    assert.ok(error instanceof EmailDeliveryError)
    assert.equal(error.statusCode, 403)
    assert.doesNotMatch(error.message, /private provider response/)
    return true
  })
})

test('Resend configuration requires both variables and a valid sender address', () => {
  assert.throws(
    () => createResendEmailSenderFromEnv({ RESEND_API_KEY: 're_test_key' }),
    /RESEND_API_KEY and EMAIL_FROM are required/,
  )
  assert.throws(
    () => createResendEmailSenderFromEnv({
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'not-an-email',
    }),
    /EMAIL_FROM must be a valid email address/,
  )
})
