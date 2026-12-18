import 'dotenv/config'
import { createApp } from './app'
import { KyselyAuthRepository } from './repositories/auth.repository'
import { DefaultAuthService } from './services/auth.service'
import { DefaultSessionsService } from './services/sessions.service'
import { createAuthenticateMiddleware } from './middleware/authenticate'
import { getAccessTokenSecret } from './security/access-tokens'
import { db, pool } from './db'
import { KyselyAccountRepository } from './repositories/account.repository'
import { DefaultAccountService } from './services/account.service'
import { createResendEmailSenderFromEnv } from './email/resend-email'
import { resolveAppEnv } from './config/app-env'
import { resolveTrustProxyHops } from './config/trust-proxy'
import { KyselyEmployeeImportRepository } from './repositories/employee-import.repository'
import { DefaultEmployeeImportService } from './services/employee-import.service'

const PORT = process.env.PORT ?? 3000
const TRUST_PROXY_HOPS = resolveTrustProxyHops(process.env.TRUST_PROXY_HOPS)
const { appEnv: APP_ENV, secureCookies: SECURE_COOKIES } = resolveAppEnv(process.env.APP_ENV)
const accessTokenSecret = getAccessTokenSecret()
const frontendOriginValue = process.env.FRONTEND_ORIGIN

if (!frontendOriginValue) {
  throw new Error('FRONTEND_ORIGIN is required.')
}

const parsedFrontendOrigin = new URL(frontendOriginValue)
if (parsedFrontendOrigin.origin !== frontendOriginValue) {
  throw new Error('FRONTEND_ORIGIN must be an origin without a path.')
}

const authRepository = new KyselyAuthRepository(db)
const authService = new DefaultAuthService(authRepository, accessTokenSecret)
const sessionsService = new DefaultSessionsService(authRepository)
const accountRepository = new KyselyAccountRepository(db)
const accountService = new DefaultAccountService(
  accountRepository,
  createResendEmailSenderFromEnv(),
  frontendOriginValue,
)
const employeeImportService = new DefaultEmployeeImportService(new KyselyEmployeeImportRepository(db))
const authenticate = createAuthenticateMiddleware(authRepository, accessTokenSecret)

const app = createApp({
  accountService,
  appEnv: APP_ENV,
  authService,
  authenticate,
  employeeImportService,
  checkDatabase: async () => {
    await pool.query('select 1')
  },
  commit: process.env.RENDER_GIT_COMMIT || undefined,
  frontendOrigin: frontendOriginValue,
  secureCookies: SECURE_COOKIES,
  sessionsService,
  trustProxyHops: TRUST_PROXY_HOPS,
})

const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`)
})

let isShuttingDown = false

process.on('SIGTERM', () => {
  if (isShuttingDown) return
  isShuttingDown = true

  void (async () => {
    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    } catch (error) {
      console.error('Error closing HTTP server:', error)
      process.exitCode = 1
    }

    try {
      await pool.end()
    } catch (error) {
      console.error('Error closing database pool:', error)
      process.exitCode = 1
    }
  })()
})