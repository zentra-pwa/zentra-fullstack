import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { secondaryButtonClass } from '../../../app/components/button/button-styles'

export default function BackToLogin() {
  return (
    <Link to="/login" className={secondaryButtonClass}>
      <ArrowLeft className="size-5" strokeWidth={1.5} aria-hidden="true" />
      Volver al inicio de sesión
    </Link>
  )
}
