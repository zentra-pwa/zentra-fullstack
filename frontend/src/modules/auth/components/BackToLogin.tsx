import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { secondaryButtonClass } from '../../../app/components/button/button-styles'
import { loginPath } from '../session/access'
import { usePortal } from '../session/usePortal'

export default function BackToLogin() {
  const portal = usePortal()

  return (
    <Link to={loginPath(portal)} className={secondaryButtonClass}>
      <ArrowLeft className="size-5" strokeWidth={1.5} aria-hidden="true" />
      Volver al inicio de sesión
    </Link>
  )
}
