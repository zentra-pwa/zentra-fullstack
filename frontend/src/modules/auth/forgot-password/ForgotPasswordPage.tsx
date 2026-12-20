import { Mail, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { requestPasswordReset } from './forgot-password'
import AuthLayout from '../components/AuthLayout'
import BackToLogin from '../components/BackToLogin'
import { secondaryButtonClass } from '../../../app/components/button/button-styles'
import PrimaryButton from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import TextField from '../../../app/components/form/TextField'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    const result = await requestPasswordReset(email)

    if (result.error) setError(result.error)
    else setIsSent(true)
    setIsSubmitting(false)
  }

  return (
    <AuthLayout
      title={isSent ? 'Revisa tu correo' : 'Recupera tu acceso'}
      subtitle={isSent
        ? 'Si la cuenta existe, te enviamos un enlace para crear una contraseña nueva.'
        : 'Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.'}
    >
      {isSent ? (
        <div role="status" className="flex flex-col gap-8 transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:starting:scale-100">
          <div className="flex items-start gap-4 rounded-xl bg-slate-50 p-5">
            <MailCheck className="size-7 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
            <p className="min-w-0 text-sm leading-relaxed text-slate-500">
              <span className="block text-base font-semibold break-all text-slate-800">{email}</span>
              El enlace vence en poco tiempo. Si no lo ves, mira en la carpeta de spam.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <button type="button" className={secondaryButtonClass} onClick={() => setIsSent(false)}>
              Usar otro correo
            </button>
            <BackToLogin />
          </div>
        </div>
      ) : (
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
              {isSubmitting ? 'Enviando...' : 'Enviar enlace'}
            </PrimaryButton>
            <BackToLogin />
          </div>
        </form>
      )}
    </AuthLayout>
  )
}
