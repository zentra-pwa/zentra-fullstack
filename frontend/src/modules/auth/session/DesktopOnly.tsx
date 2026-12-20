import { Monitor } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { primaryButtonClass } from '../../../app/components/button/button-styles'
import ErrorScreen from '../../../app/components/error/ErrorScreen'
import { useDesktopBrowser } from './device'

export default function DesktopOnly({ children }: { children: ReactNode }) {
  if (useDesktopBrowser()) return children

  return (
    <ErrorScreen
      code={<Monitor className="size-24 text-primary sm:size-28" strokeWidth={1.25} aria-hidden="true" />}
      title="El backoffice es solo para computadora"
      message="Ábrelo desde una computadora. Desde este dispositivo puedes entrar a tu portal de empleado."
      action={<Link to="/" className={primaryButtonClass}>Ir a mi portal de empleado</Link>}
    />
  )
}
