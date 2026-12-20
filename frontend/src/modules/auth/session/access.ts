import type { Portal, SessionUser } from './session'

export const homePath = (portal: Portal) => portal === 'backoffice' ? '/backoffice' : '/'
export const loginPath = (portal: Portal) => portal === 'backoffice' ? '/backoffice/login' : '/login'

/** Solo decide qué se muestra: los permisos reales los comprueba el backend. */
export function canEnter(user: SessionUser | null, portal: Portal): boolean {
  if (!user) return false
  return portal === 'empleado' || (user.portal === 'backoffice' && user.role === 'rrhh')
}

/** Tras iniciar sesión vuelve a la ruta pedida solo si pertenece al portal del login usado. */
export function destinationAfterLogin(portal: Portal, from: string | undefined): string {
  const isBackofficePath = from === '/backoffice' || from?.startsWith('/backoffice/')
  return from && isBackofficePath === (portal === 'backoffice') ? from : homePath(portal)
}
