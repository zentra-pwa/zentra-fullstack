import { describe, expect, it } from 'vitest'
import { canEnter, destinationAfterLogin } from './access'
import type { SessionUser } from './session'

const as = (role: SessionUser['role'], portal: SessionUser['portal']): SessionUser => ({ employeeId: 1, role, portal })

describe('acceso a los portales', () => {
  it.each([
    ['sin sesión', null, false, false],
    ['empleado', as('empleado', 'empleado'), true, false],
    ['RR. HH. por el portal de empleado', as('rrhh', 'empleado'), true, false],
    ['RR. HH. por el backoffice', as('rrhh', 'backoffice'), true, true],
    ['sesión de backoffice que perdió el rol', as('empleado', 'backoffice'), true, false],
  ])('%s', (_label, user, employee, backoffice) => {
    expect(canEnter(user, 'empleado')).toBe(employee)
    expect(canEnter(user, 'backoffice')).toBe(backoffice)
  })

  it('vuelve a la ruta pedida solo dentro del mismo portal', () => {
    expect(destinationAfterLogin('empleado', '/mi-equipo')).toBe('/mi-equipo')
    expect(destinationAfterLogin('empleado', '/backoffice')).toBe('/')
    expect(destinationAfterLogin('backoffice', '/backoffice/x')).toBe('/backoffice/x')
    expect(destinationAfterLogin('backoffice', '/mi-equipo')).toBe('/backoffice')
    expect(destinationAfterLogin('backoffice', undefined)).toBe('/backoffice')
  })
})
