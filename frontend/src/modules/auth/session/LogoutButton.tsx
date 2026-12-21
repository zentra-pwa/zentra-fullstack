import { useState } from 'react'
import { PrimaryButton } from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import { logout } from './session'

/** Cierra la sesión; si el servidor no lo confirma, la deja abierta y avisa. */
export default function LogoutButton() {
  const [error, setError] = useState('')
  const [isLeaving, setIsLeaving] = useState(false)

  async function leave() {
    setError('')
    setIsLeaving(true)
    const message = await logout()
    // Si se cerró, la guarda de ruta ya está llevando al login.
    if (message) {
      setError(message)
      setIsLeaving(false)
    }
  }

  return (
    <div className="flex w-full max-w-xs flex-col gap-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <PrimaryButton type="button" onClick={leave} disabled={isLeaving}>
        {isLeaving ? 'Cerrando sesión...' : 'Cerrar sesión'}
      </PrimaryButton>
    </div>
  )
}
