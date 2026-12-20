export interface AccountTokenRecipient {
  employeeEmail: string
  employeeName: string
}

export interface PasswordAccount extends AccountTokenRecipient {
  passwordHash: string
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
  resetPassword(token: string, password: string): Promise<void>
  changePassword(
    employeeId: number,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void>
}
