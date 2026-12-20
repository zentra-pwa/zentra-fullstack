import assert from 'node:assert/strict'
import bcrypt from 'bcrypt'
import { test } from 'node:test'
import type {
  AccountRepository,
  AccountTokenRecipient,
} from '../auth/account.types'
import type { EmailSender, OutgoingEmail } from '../email/resend-email'
import { hashAccountToken } from '../security/account-tokens'
import { hashResetCode } from '../security/reset-codes'
import { DefaultAccountService } from './account.service'

const SECRET = 'unit-test-reset-code-secret-0123456789'

class FakeAccountRepository implements AccountRepository {
  activationRecipient: AccountTokenRecipient | undefined = {
    employeeEmail: 'employee@example.com',
    employeeName: 'Ada Employee',
  }
  resetRecipient: AccountTokenRecipient | undefined
  activationHash: string | undefined
  resetRequestEmail: string | undefined
  resetHash: string | undefined
  activationPasswordHash: string | undefined
  resetPasswordHash: string | undefined
  currentPasswordHash: string | undefined
  activationResult = true
  resetResult = true
  activationTokenUsable = true
  resetTokenUsable = true

  async hasUsableActivationToken(): Promise<boolean> {
    return this.activationTokenUsable
  }

  async issueActivationToken(
    _employeeId: number,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined> {
    this.activationHash = tokenHash
    return this.activationRecipient
  }

  async completeActivation(_tokenHash: string, passwordHash: string): Promise<boolean> {
    this.activationPasswordHash = passwordHash
    return this.activationResult
  }

  resetCodeRecipient: AccountTokenRecipient | undefined
  issuedCode: { code: string; hash: string } | undefined
  redeemed: { email: string; codeHash: string; tokenHash: string } | undefined
  redeemResult = true

  async issuePasswordResetCode(email: string, createCandidate: (employeeId: number) => { code: string; hash: string }) {
    this.resetRequestEmail = email
    if (!this.resetCodeRecipient) return undefined
    this.issuedCode = createCandidate(27)
    return { ...this.resetCodeRecipient, code: this.issuedCode.code }
  }

  async redeemPasswordResetCode(email: string, hashCode: (employeeId: number) => string, tokenHash: string) {
    this.redeemed = { email, codeHash: hashCode(27), tokenHash }
    return this.redeemResult
  }

  async getPasswordAccountForResetToken() {
    return this.resetTokenUsable ? this.getPasswordAccount() : undefined
  }

  async issuePasswordResetToken(
    email: string,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined> {
    this.resetRequestEmail = email
    this.resetHash = tokenHash
    return this.resetRecipient
  }

  async completePasswordReset(_tokenHash: string, passwordHash: string): Promise<boolean> {
    this.resetPasswordHash = passwordHash
    return this.resetResult
  }

  changeResult = true
  changedWith: { employeeId: number; sessionId: string; newHash: string } | undefined

  async getPasswordAccount() {
    return this.currentPasswordHash
      ? { passwordHash: this.currentPasswordHash, employeeEmail: 'employee@example.com', employeeName: 'Ada Employee' }
      : undefined
  }

  async changePassword(
    employeeId: number,
    sessionId: string,
    _currentPasswordHash: string,
    newHash: string,
  ): Promise<boolean> {
    this.changedWith = { employeeId, sessionId, newHash }
    return this.changeResult
  }
}

class FakeEmailSender implements EmailSender {
  sent: OutgoingEmail[] = []

  async send(email: OutgoingEmail): Promise<void> {
    this.sent.push(email)
  }
}

test('activation invitation sends a link while persisting only a token hash', async () => {
  const repository = new FakeAccountRepository()
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(
    repository,
    sender,
    'https://frontend.example.com',
    SECRET,
  )

  await service.inviteEmployee(27)

  const linkLine = sender.sent[0].text
    .split('\n')
    .find((line) => line.startsWith('Activar cuenta: '))
  assert.ok(linkLine)
  const link = new URL(linkLine.slice('Activar cuenta: '.length))
  const token = link.searchParams.get('token')

  assert.equal(link.pathname, '/activate-account')
  assert.ok(token)
  assert.equal(repository.activationHash, hashAccountToken(token))
  assert.equal(repository.activationHash?.includes(token), false)
})

test('password reset requests do not send for unknown accounts', async () => {
  const repository = new FakeAccountRepository()
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com', SECRET)

  await service.requestPasswordReset('user@example.com')

  assert.equal(repository.resetRequestEmail, 'user@example.com')
  assert.equal(sender.sent.length, 0)
})

test('account activation enforces the password policy before persisting a hash', async () => {
  const repository = new FakeAccountRepository()
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com', SECRET)

  await assert.rejects(
    service.activateAccount('A'.repeat(43), 'short'),
    (error: unknown) => {
      assert.equal((error as { code?: string }).code, 'invalid_password')
      return true
    },
  )
  assert.equal(repository.activationPasswordHash, undefined)
})

test('unknown account tokens are rejected before bcrypt work', async () => {
  const repository = new FakeAccountRepository()
  repository.activationTokenUsable = false
  repository.resetTokenUsable = false
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com', SECRET)

  await assert.rejects(service.activateAccount('A'.repeat(43), 'A secure password 7'))
  await assert.rejects(service.resetPassword('B'.repeat(43), 'Another safe password 7'))

  assert.equal(repository.activationPasswordHash, undefined)
  assert.equal(repository.resetPasswordHash, undefined)
})

test('password reset rejects the current password without consuming its token', async () => {
  const repository = new FakeAccountRepository()
  const password = 'The current secure password 7'
  repository.currentPasswordHash = await bcrypt.hash(password, 4)
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com', SECRET)

  await assert.rejects(
    service.resetPassword('B'.repeat(43), password),
    (error: unknown) => {
      assert.equal((error as { code?: string }).code, 'password_reuse')
      assert.equal((error as Error).message, 'La nueva contraseña debe ser diferente a tu contraseña actual.')
      return true
    },
  )

  assert.equal(repository.resetPasswordHash, undefined)
  assert.equal(sender.sent.length, 0)
})

test('password reset accepts a different password', async () => {
  const repository = new FakeAccountRepository()
  repository.currentPasswordHash = await bcrypt.hash('The current secure password 7', 4)
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com', SECRET)

  await service.resetPassword('B'.repeat(43), 'A different secure password 7')

  assert.equal(sender.sent.length, 1)
  assert.equal(sender.sent[0].to, 'employee@example.com')
  assert.equal(sender.sent[0].subject, 'Tu contraseña de Zentra cambió')

  assert.equal(
    await bcrypt.compare('A different secure password 7', repository.resetPasswordHash ?? ''),
    true,
  )
})

test('account activation stores a bcrypt hash and consumes only the token hash', async () => {
  const repository = new FakeAccountRepository()
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com', SECRET)
  const token = 'A'.repeat(43)
  const password = 'A secure password 7'

  await service.activateAccount(token, password)

  assert.equal(repository.activationPasswordHash?.includes(password), false)
  assert.equal(
    await bcrypt.compare(password, repository.activationPasswordHash ?? ''),
    true,
  )
})

test('password reset sends a code and stores only its keyed hash', async () => {
  const repository = new FakeAccountRepository()
  repository.resetCodeRecipient = { employeeEmail: 'employee@example.com', employeeName: 'Ada Employee' }
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com', SECRET)

  await service.requestPasswordReset('employee@example.com')

  const { code, hash } = repository.issuedCode!
  assert.ok(sender.sent[0].text.includes(`Código de verificación: ${code}`))
  assert.equal(hash, hashResetCode(SECRET, 27, code))
})

test('a correct code is exchanged for a reset token, a wrong one is rejected', async () => {
  const repository = new FakeAccountRepository()
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com', SECRET)

  const token = await service.verifyResetCode('employee@example.com', '123456')

  assert.equal(repository.redeemed?.codeHash, hashResetCode(SECRET, 27, '123456'))
  assert.equal(repository.redeemed?.tokenHash, hashAccountToken(token))

  repository.redeemResult = false
  await assert.rejects(service.verifyResetCode('employee@example.com', '000000'), { code: 'invalid_reset_code' })
})

const CURRENT = 'The current secure password 7'
const NEXT = 'A different secure password 7'

async function changeSetup() {
  const repository = new FakeAccountRepository()
  repository.currentPasswordHash = await bcrypt.hash(CURRENT, 4)
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com', SECRET)
  return { repository, sender, service }
}

test('password change stores a bcrypt hash for the authenticated session', async () => {
  const { repository, sender, service } = await changeSetup()

  await service.changePassword(7, 'session-1', CURRENT, NEXT)

  assert.equal(sender.sent.length, 1)
  assert.equal(sender.sent[0].to, 'employee@example.com')
  assert.match(sender.sent[0].text, /https:\/\/frontend\.example\.com\/forgot-password/)
  assert.doesNotMatch(sender.sent[0].text + sender.sent[0].html, /un solo uso|utilizarse una vez/)
  assert.equal((sender.sent[0].text + sender.sent[0].html).includes(NEXT), false)

  assert.equal(repository.changedWith?.employeeId, 7)
  assert.equal(repository.changedWith?.sessionId, 'session-1')
  assert.equal(await bcrypt.compare(NEXT, repository.changedWith?.newHash ?? ''), true)
})

test('password change rejects bad input without writing', async () => {
  const { repository, sender, service } = await changeSetup()

  for (const [current, next, code] of [
    ['wrong password value', NEXT, 'invalid_current_password'],
    [CURRENT, 'short', 'invalid_password'],
    [CURRENT, 'x'.repeat(73), 'invalid_password'],
    [CURRENT, CURRENT, 'password_reuse'],
  ]) {
    await assert.rejects(service.changePassword(7, 's', current, next), { code })
  }
  assert.equal(repository.changedWith, undefined)
  assert.equal(sender.sent.length, 0)
})

test('a failing email does not undo or fail the password change', async (t) => {
  const { repository, sender, service } = await changeSetup()
  const logged = t.mock.method(console, 'error', () => {})
  sender.send = async () => { throw new Error('provider down') }

  await service.changePassword(7, 's', CURRENT, NEXT)
  await new Promise(setImmediate)

  assert.ok(repository.changedWith)
  assert.equal(logged.mock.callCount(), 1)
})

test('password change fails for an unusable account or a concurrent change', async () => {
  const { repository, service } = await changeSetup()

  repository.changeResult = false
  await assert.rejects(service.changePassword(7, 's', CURRENT, NEXT), { code: 'invalid_current_password' })

  repository.currentPasswordHash = undefined
  repository.changedWith = undefined
  await assert.rejects(service.changePassword(7, 's', CURRENT, NEXT), { code: 'invalid_current_password' })
  assert.equal(repository.changedWith, undefined)
})
