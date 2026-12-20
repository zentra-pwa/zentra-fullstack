import type { Portal, SessionUser } from './session'

export const portalOf = (pathname: string): Portal =>
  pathname === '/backoffice' || pathname.startsWith('/backoffice/') ? 'backoffice' : 'empleado'

/** La misma pantalla de cuenta en cada portal: `/login` o `/backoffice/login`. */
export const portalPath = (portal: Portal, path: string) => portal === 'backoffice' ? `/backoffice${path}` : path

export const homePath = (portal: Portal) => portal === 'backoffice' ? '/backoffice' : '/'
export const loginPath = (portal: Portal) => portalPath(portal, '/login')

/** Solo decide qué se muestra: los permisos reales los comprueba el backend. */
export function canEnter(user: SessionUser | null, portal: Portal): boolean {
  if (!user) return false
  return portal === 'empleado' || (user.portal === 'backoffice' && user.role === 'rrhh')
}

/** Tras iniciar sesión vuelve a la ruta pedida solo si pertenece al portal del login usado. */
export function destinationAfterLogin(portal: Portal, from: string | undefined): string {
  return from && portalOf(from) === portal ? from : homePath(portal)
}
