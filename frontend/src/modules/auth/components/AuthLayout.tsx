import { useLocation } from 'react-router'
import BackofficeLayout from '../../rrhh/BackofficeLayout'
import EmployeeLayout from '../../empleado/EmployeeLayout'
import { portalOf } from '../session/access'
import type { AuthLayoutProps } from './auth-layout-parts'

/** Elige el diseño según el portal; cada portal tiene el suyo en su carpeta (`empleado/`, `rrhh/`). */
export default function AuthLayout(props: AuthLayoutProps) {
  return portalOf(useLocation().pathname) === 'backoffice' ? <BackofficeLayout {...props} /> : <EmployeeLayout {...props} />
}
