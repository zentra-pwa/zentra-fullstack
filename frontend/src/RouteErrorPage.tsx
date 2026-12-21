import { primaryButtonClass } from './app/components/button/button-styles'
import ErrorScreen from './app/components/error/ErrorScreen'
import { homePath } from './modules/auth/session/access'
import { usePortal } from './modules/auth/session/usePortal'

/** Fallo inesperado al pintar una pantalla. No muestra detalles técnicos. */
export function RouteErrorPage() {
  const home = homePath(usePortal())

  return (
    <ErrorScreen
      code="Error"
      title="Algo salió mal"
      message="No pudimos mostrar esta pantalla. Inténtalo de nuevo; si sigue fallando, contacta a soporte."
      // Enlace normal, no del router: recarga la aplicación y descarta el estado roto.
      action={<a href={home} className={primaryButtonClass}>Volver al inicio</a>}
    />
  )
}
