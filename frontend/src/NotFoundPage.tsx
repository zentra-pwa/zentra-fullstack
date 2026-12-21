import { Link } from 'react-router'
import { primaryButtonClass } from './app/components/button/button-styles'
import ErrorScreen from './app/components/error/ErrorScreen'
import { homePath } from './modules/auth/session/access'
import { usePortal } from './modules/auth/session/usePortal'

export function NotFoundPage() {
  const home = homePath(usePortal())

  return (
    <ErrorScreen
      code="404"
      title="Página no encontrada"
      message="La dirección que buscas no existe o cambió de lugar."
      action={<Link to={home} className={primaryButtonClass}>Volver al inicio</Link>}
    />
  )
}
