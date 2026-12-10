export const APP_ENVS = ['local', 'dev', 'production'] as const

export type AppEnv = (typeof APP_ENVS)[number]

export interface AppEnvConfig {
  appEnv: AppEnv
  secureCookies: boolean
}

export function resolveAppEnv(value: string | undefined): AppEnvConfig {
  if (value === undefined) return { appEnv: 'local', secureCookies: false }

  const appEnv = APP_ENVS.find((allowed) => allowed === value)
  if (!appEnv) {
    throw new Error(
      `APP_ENV must be one of: ${APP_ENVS.join(', ')} (received ${JSON.stringify(value)}).`,
    )
  }

  // Cookies must be Secure everywhere except the local HTTP development setup.
  return { appEnv, secureCookies: appEnv !== 'local' }
}
