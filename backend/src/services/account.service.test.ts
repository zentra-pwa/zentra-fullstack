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

test('password reset requests normalize email and do not send for unknown accounts', async () => {
  const repository = new FakeAccountRepository()
  const sender = new FakeEmailSender()
  const service = new DefaultAccountService(repository, sender, 'https://frontend.example.com')

  await service.requestPasswordReset('  USER@Example.COM ')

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
