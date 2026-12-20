export interface AccountTokenRecipient {
  employeeEmail: string
  employeeName: string
}

export interface PasswordAccount extends AccountTokenRecipient {
  passwordHash: string
}

export interface ResetCodeCandidate {
  code: string
  hash: string
}

export interface AccountRepository {
  hasUsableActivationToken(tokenHash: string): Promise<boolean>
  issueActivationToken(
    employeeId: number,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined>
  completeActivation(tokenHash: string, passwordHash: string): Promise<boolean>
  getPasswordAccountForResetToken(tokenHash: string): Promise<PasswordAccount | undefined>
  issuePasswordResetToken(
    email: string,
    tokenHash: string,
  ): Promise<AccountTokenRecipient | undefined>
  completePasswordReset(tokenHash: string, passwordHash: string): Promise<boolean>
  /** Devuelve undefined si la cuenta no puede recibir un código ahora. */
  issuePasswordResetCode(
    email: string,
    createCandidate: (employeeId: number) => ResetCodeCandidate,
  ): Promise<(AccountTokenRecipient & { code: string }) | undefined>
  /** Si el código coincide, lo sustituye por `newTokenHash`; si no, cuenta el intento. */
  redeemPasswordResetCode(
    email: string,
    hashCode: (employeeId: number) => string,
    newTokenHash: string,
  ): Promise<boolean>
  getPasswordAccount(employeeId: number): Promise<PasswordAccount | undefined>
  /** Devuelve false si el hash guardado ya no es `currentPasswordHash`. */
  changePassword(
    employeeId: number,
    sessionId: string,
    currentPasswordHash: string,
    newPasswordHash: string,
  ): Promise<boolean>
}

export interface AccountService {
  inviteEmployee(employeeId: number): Promise<void>
  activateAccount(token: string, password: string): Promise<void>
  requestPasswordReset(email: string): Promise<void>
  /** Canjea el código del correo por un token de un solo uso para `resetPassword`. */
  verifyResetCode(email: string, code: string): Promise<string>
  resetPassword(token: string, password: string): Promise<void>
  changePassword(
    employeeId: number,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void>
}
