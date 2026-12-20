import { useState } from 'react'
import Logo from '../../app/components/brand/Logo'
import PrimaryButton from '../../app/components/button/PrimaryButton'
import FormAlert from '../../app/components/form/FormAlert'
import { logout, type Portal } from '../auth/session/session'

/** Inicio provisional de cada portal, hasta que existan sus pantallas. */
export function HomePage({ portal }: { portal: Portal }) {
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
    <main className="enter flex min-h-svh flex-col items-center justify-center gap-6 bg-white px-6 text-center">
      <Logo />
      <h1 className="text-3xl font-bold tracking-tight text-primary">
        {portal === 'backoffice' ? 'Backoffice de RR. HH.' : 'Portal del empleado'}
      </h1>
      <p className="text-slate-500">Estamos construyendo esta pantalla.</p>
      <div className="flex w-full max-w-xs flex-col gap-4">
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <PrimaryButton type="button" onClick={leave} disabled={isLeaving}>
          {isLeaving ? 'Cerrando sesión...' : 'Cerrar sesión'}
        </PrimaryButton>
      </div>
    </main>
  )
}
