import { Lock, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { login } from './login'
import { destinationAfterLogin } from '../session/access'
import type { Portal } from '../session/session'
import AuthLayout from '../components/AuthLayout'
import PrimaryButton from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import PasswordField from '../../../app/components/form/PasswordField'
import TextField from '../../../app/components/form/TextField'

export function LoginPage({ portal = 'empleado' }: { portal?: Portal }) {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    const result = await login(email, password, portal)

    if ('error' in result) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      navigate(destinationAfterLogin(portal, from), { replace: true })
    }
  }

  return (
    <AuthLayout title={portal === 'backoffice' ? 'Acceso backoffice' : 'Inicia sesión'}
      subtitle={portal === 'backoffice' ? 'Solo para Recursos Humanos.' : 'Ingresa a tu cuenta corporativa para continuar.'}>
      <form onSubmit={submit} className="flex flex-col gap-7">
        <TextField
          label="Correo corporativo"
          icon={<Mail className="size-5" strokeWidth={1.5} aria-hidden="true" />}
          type="email"
          autoComplete="username"
          placeholder="nombre@empresa.com"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Contraseña"
          labelAction={
            <Link to="/forgot-password" className="text-sm font-medium text-tertiary hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          }
          icon={<Lock className="size-5" strokeWidth={1.5} aria-hidden="true" />}
          autoComplete="current-password"
          placeholder="••••••••••••"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && <FormAlert tone="error">{error}</FormAlert>}

        <PrimaryButton type="submit" disabled={isSubmitting} className="mt-3">
          {isSubmitting ? 'Ingresando...' : 'Iniciar sesión'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
