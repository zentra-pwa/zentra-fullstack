import type { AccountRepository, AccountService, AccountTokenRecipient } from '../auth/account.types'
import { HttpError } from '../errors/http-error'
import type { EmailSender } from '../email/resend-email'
import { createActivationEmail, createPasswordChangedEmail, createPasswordResetCodeEmail } from '../email/account-email-content'
import { hashAccountToken, isAccountTokenFormatValid, createAccountToken } from '../security/account-tokens'
import {
  hashPassword,
  isBcryptPasswordLengthValid,
  verifyPassword,
} from '../security/passwords'
import { createResetCode, hashResetCode } from '../security/reset-codes'

const TOKEN_UNAVAILABLE = new HttpError(
  400,
  'account_token_unavailable',
  'El enlace no es válido o ya expiró.',
)
const INVALID_RESET_CODE = new HttpError(
  400,
  'invalid_reset_code',
  'El código no es válido o ya expiró.',
)
const PASSWORD_REQUIREMENTS_NOT_MET = new HttpError(
  400,
  'invalid_password',
  'La contraseña debe tener al menos 12 caracteres y no exceder 72 bytes UTF-8.',
)
const PASSWORD_REUSE_NOT_ALLOWED = new HttpError(
  400,
  'password_reuse',
  'La nueva contraseña debe ser diferente a tu contraseña actual.',
)

const INVALID_CURRENT_PASSWORD = new HttpError(
  400,
  'invalid_current_password',
  'La contraseña actual no es correcta.',
)

function isNewPasswordValid(password: string): boolean {
  return [...password].length >= 12 && isBcryptPasswordLengthValid(password)
}

export class DefaultAccountService implements AccountService {
  constructor(
    private readonly repository: AccountRepository,
    private readonly emailSender: EmailSender,
    private readonly frontendOrigin: string,
    private readonly resetCodeSecret: string,
  ) {}

  async inviteEmployee(employeeId: number): Promise<void> {
    const token = createAccountToken()
    const recipient = await this.repository.issueActivationToken(
      employeeId,
      hashAccountToken(token),
    )

    if (!recipient) {
      throw new HttpError(
        404,
        'employee_not_invitable',
        'No se pudo invitar a este empleado.',
      )
    }

    await this.emailSender.send(createActivationEmail(
      recipient.employeeEmail,
      recipient.employeeName,
      this.createLink('/activate-account', token),
    ))
  }

  async activateAccount(token: string, password: string): Promise<void> {
    if (!isAccountTokenFormatValid(token)) throw TOKEN_UNAVAILABLE
    if (!isNewPasswordValid(password)) throw PASSWORD_REQUIREMENTS_NOT_MET

    const tokenHash = hashAccountToken(token)
    if (!await this.repository.hasUsableActivationToken(tokenHash)) {
      throw TOKEN_UNAVAILABLE
    }

    const activated = await this.repository.completeActivation(tokenHash, await hashPassword(password))

    if (!activated) throw TOKEN_UNAVAILABLE
  }

  async requestPasswordReset(email: string): Promise<void> {
    const recipient = await this.repository.issuePasswordResetCode(email, (employeeId) => {
      const code = createResetCode()
      return { code, hash: hashResetCode(this.resetCodeSecret, employeeId, code) }
    })

    if (!recipient) return

    await this.emailSender.send(createPasswordResetCodeEmail(
      recipient.employeeEmail,
      recipient.employeeName,
      recipient.code,
      new URL('/forgot-password', this.frontendOrigin).toString(),
    ))
  }

  async verifyResetCode(email: string, code: string): Promise<string> {
    const token = createAccountToken()
    const redeemed = await this.repository.redeemPasswordResetCode(
      email,
      (employeeId) => hashResetCode(this.resetCodeSecret, employeeId, code),
      hashAccountToken(token),
    )

    if (!redeemed) throw INVALID_RESET_CODE

    return token
  }

  async resetPassword(token: string, password: string): Promise<void> {
    if (!isAccountTokenFormatValid(token)) throw TOKEN_UNAVAILABLE
    if (!isNewPasswordValid(password)) throw PASSWORD_REQUIREMENTS_NOT_MET

    const tokenHash = hashAccountToken(token)
    const account = await this.repository.getPasswordAccountForResetToken(tokenHash)
    if (!account) throw TOKEN_UNAVAILABLE
    if (await verifyPassword(password, account.passwordHash)) throw PASSWORD_REUSE_NOT_ALLOWED

    const reset = await this.repository.completePasswordReset(tokenHash, await hashPassword(password))

    if (!reset) throw TOKEN_UNAVAILABLE

    this.notifyPasswordChanged(account)
  }

  async changePassword(
    employeeId: number,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    if (!isNewPasswordValid(newPassword)) throw PASSWORD_REQUIREMENTS_NOT_MET

    const account = await this.repository.getPasswordAccount(employeeId)
    if (!account || !await verifyPassword(currentPassword, account.passwordHash)) {
      throw INVALID_CURRENT_PASSWORD
    }
    if (newPassword === currentPassword) throw PASSWORD_REUSE_NOT_ALLOWED

    const changed = await this.repository.changePassword(
      employeeId,
      sessionId,
      account.passwordHash,
      await hashPassword(newPassword),
    )

    // Otra petición cambió la contraseña entre la verificación y la escritura.
    if (!changed) throw INVALID_CURRENT_PASSWORD

    this.notifyPasswordChanged(account)
  }

  // Sin await: la contraseña ya cambió, un fallo del correo no debe parecer que no.
  private notifyPasswordChanged({ employeeEmail, employeeName }: AccountTokenRecipient): void {
    void this.emailSender.send(createPasswordChangedEmail(
      employeeEmail,
      employeeName,
      new URL('/forgot-password', this.frontendOrigin).toString(),
    )).catch((error: unknown) => {
      console.error('Password changed email failed:', error instanceof Error ? error.name : 'UnknownError')
    })
  }

  private createLink(path: string, token: string): string {
    const link = new URL(path, this.frontendOrigin)
    link.searchParams.set('token', token)
    return link.toString()
  }
}
