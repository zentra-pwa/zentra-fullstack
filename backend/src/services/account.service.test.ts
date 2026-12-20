import assert from 'node:assert/strict'
import bcrypt from 'bcrypt'
import { test } from 'node:test'
import type {
  AccountRepository,
  AccountTokenRecipient,
} from '../auth/account.types'
import type { EmailSender, OutgoingEmail } from '../email/resend-email'
import { hashAccountToken } from '../security/account-tokens'
import { DefaultAccountService } from './account.service'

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

  async getPasswordHashForUsableResetToken(): Promise<string | undefined> {
    return this.resetTokenUsable ? this.currentPasswordHash : undefined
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

  async getPasswordHash(): Promise<string | undefined> {
    return this.currentPasswordHash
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
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com')

  await service.requestPasswordReset('user@example.com')

  assert.equal(repository.resetRequestEmail, 'user@example.com')
  assert.equal(sender.sent.length, 0)
})

test('account activation enforces the password policy before persisting a hash', async () => {
  const repository = new FakeAccountRepository()
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')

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
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')

  await assert.rejects(service.activateAccount('A'.repeat(43), 'a secure password'))
  await assert.rejects(service.resetPassword('B'.repeat(43), 'another safe password'))

  assert.equal(repository.activationPasswordHash, undefined)
  assert.equal(repository.resetPasswordHash, undefined)
})

test('password reset rejects the current password without consuming its token', async () => {
  const repository = new FakeAccountRepository()
  const password = 'the current secure password'
  repository.currentPasswordHash = await bcrypt.hash(password, 4)
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')

  await assert.rejects(
    service.resetPassword('B'.repeat(43), password),
    (error: unknown) => {
      assert.equal((error as { code?: string }).code, 'password_reuse')
      assert.equal((error as Error).message, 'La nueva contraseña debe ser diferente a tu contraseña actual.')
      return true
    },
  )

  assert.equal(repository.resetPasswordHash, undefined)
})

test('password reset accepts a different password', async () => {
  const repository = new FakeAccountRepository()
  repository.currentPasswordHash = await bcrypt.hash('the current secure password', 4)
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')

  await service.resetPassword('B'.repeat(43), 'a different secure password')

  assert.equal(
    await bcrypt.compare('a different secure password', repository.resetPasswordHash ?? ''),
    true,
  )
})

test('account activation stores a bcrypt hash and consumes only the token hash', async () => {
  const repository = new FakeAccountRepository()
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')
  const token = 'A'.repeat(43)
  const password = 'a secure password'

  await service.activateAccount(token, password)

  assert.equal(repository.activationPasswordHash?.includes(password), false)
  assert.equal(
    await bcrypt.compare(password, repository.activationPasswordHash ?? ''),
    true,
  )
})

const CURRENT = 'the current secure password'
const NEXT = 'a different secure password'

async function changeSetup() {
  const repository = new FakeAccountRepository()
  repository.currentPasswordHash = await bcrypt.hash(CURRENT, 4)
  const service = new DefaultAccountService(repository, new FakeEmailSender(), 'https://frontend.example.com')
  return { repository, service }
}

test('password change stores a bcrypt hash for the authenticated session', async () => {
  const { repository, service } = await changeSetup()

  await service.changePassword(7, 'session-1', CURRENT, NEXT)

  assert.equal(repository.changedWith?.employeeId, 7)
  assert.equal(repository.changedWith?.sessionId, 'session-1')
  assert.equal(await bcrypt.compare(NEXT, repository.changedWith?.newHash ?? ''), true)
})

test('password change rejects bad input without writing', async () => {
  const { repository, service } = await changeSetup()

  for (const [current, next, code] of [
    ['wrong password value', NEXT, 'invalid_current_password'],
    [CURRENT, 'short', 'invalid_password'],
    [CURRENT, 'x'.repeat(73), 'invalid_password'],
    [CURRENT, CURRENT, 'password_reuse'],
  ]) {
    await assert.rejects(service.changePassword(7, 's', current, next), { code })
  }
  assert.equal(repository.changedWith, undefined)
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
