import { describe, expect, it } from 'vitest'
import { matchRoutes } from 'react-router'
import { routes } from './routes'

const matchedPath = (pathname: string) => matchRoutes(routes, pathname)?.[0].route.path

describe('routes', () => {
  it.each(['/', '/login', '/backoffice', '/backoffice/login', '/backoffice/forgot-password', '/backoffice/verify-code', '/backoffice/reset-password', '/verify-code', '/activate-account', '/forgot-password', '/reset-password'])('resuelve %s', (pathname) => {
    expect(matchedPath(pathname)).toBe(pathname)
  })

  it('envía rutas desconocidas a la página 404', () => {
    expect(matchedPath('/no-existe')).toBe('*')
  })
})
