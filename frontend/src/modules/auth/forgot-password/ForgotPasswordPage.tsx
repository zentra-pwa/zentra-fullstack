import { Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { requestPasswordReset } from './forgot-password'
import AuthLayout from '../components/AuthLayout'
import BackToLogin from '../components/BackToLogin'
import { portalPath } from '../session/access'
import { usePortal } from '../session/usePortal'
import { PrimaryButton } from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import TextField from '../../../app/components/form/TextField'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()
  const portal = usePortal()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    const result = await requestPasswordReset(email)

    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
      return
    }

    navigate(portalPath(portal, '/verify-code'), { state: { email } })
  }

  return (
    <AuthLayout section="Recuperar contraseña" title="Recupera tu acceso" subtitle="Escribe tu correo y te enviaremos un código para crear una contraseña nueva.">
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
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="mt-3 flex flex-col gap-4">
          <PrimaryButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Enviando...' : 'Enviar código'}
          </PrimaryButton>
          <BackToLogin />
        </div>
      </form>
    </AuthLayout>
  )
}
