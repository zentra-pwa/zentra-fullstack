import type { RequestHandler } from 'express'
import type { AuthService } from '../auth/auth.types'
import { HttpError } from '../errors/http-error'
import {
  readRefreshCookie,
  serializeClearedRefreshCookie,
  serializeRefreshCookie,
} from '../security/auth-cookies'
import { loginSchema } from '../schemas/auth.schemas'
import { isRefreshTokenFormatValid } from '../security/refresh-tokens'
import { ACCESS_TOKEN_TTL_SECONDS } from '../auth/policy'

export function createAuthController(
  service: AuthService,
  secureCookies: boolean,
  now: () => Date = () => new Date(),
): {
  login: RequestHandler
  refresh: RequestHandler
  logout: RequestHandler
} {
  return {
    login: async (req, res) => {
      const input = loginSchema.parse(req.body)
      const credentials = await service.login(input.email, input.password, input.portal)
      const cookieMaxAge = (credentials.expiresAt.getTime() - now().getTime()) / 1000

      res.append(
        'Set-Cookie',
        serializeRefreshCookie(credentials.refreshToken, secureCookies, cookieMaxAge),
      )
      res.status(200).json({
        accessToken: credentials.accessToken,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        tokenType: 'Bearer',
        user: {
          employeeId: credentials.employeeId,
          role: credentials.role,
          portal: credentials.portal,
        },
      })
    },

    refresh: async (req, res) => {
      const refreshToken = readRefreshCookie(req.get('cookie'))
      if (!refreshToken || !isRefreshTokenFormatValid(refreshToken)) {
        res.append('Set-Cookie', serializeClearedRefreshCookie(secureCookies))
        throw new HttpError(401, 'session_unavailable', 'La sesión ya no es válida.')
      }

      try {
        const credentials = await service.refresh(refreshToken)
        const cookieMaxAge = (credentials.expiresAt.getTime() - now().getTime()) / 1000

        res.append(
          'Set-Cookie',
          serializeRefreshCookie(credentials.refreshToken, secureCookies, cookieMaxAge),
        )
        res.status(200).json({
          accessToken: credentials.accessToken,
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          tokenType: 'Bearer',
          user: {
            employeeId: credentials.employeeId,
            role: credentials.role,
          portal: credentials.portal,
          },
        })
      } catch (error) {
        if (error instanceof HttpError && error.status === 401) {
          res.append('Set-Cookie', serializeClearedRefreshCookie(secureCookies))
        }
        throw error
      }
    },

    logout: async (req, res) => {
      const refreshToken = readRefreshCookie(req.get('cookie'))
      await service.logout(refreshToken)
      res.append('Set-Cookie', serializeClearedRefreshCookie(secureCookies))
      res.status(204).end()
    },
  }
}
