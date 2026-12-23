import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { PrimaryButton } from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import AuthLayout from '../components/AuthLayout'
import BackToLogin from '../components/BackToLogin'
import { portalPath } from '../session/access'
import { usePortal } from '../session/usePortal'
import { requestPasswordReset } from '../forgot-password/forgot-password'
import CodeInput from './CodeInput'
import { CODE_LENGTH, verifyResetCode } from './verify-code'

export function VerifyCodePage() {
  const email = (useLocation().state as { email?: string } | null)?.email
  const navigate = useNavigate()
  const portal = usePortal()
  const input = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)

  // Sin el correo no hay nada que verificar: se vuelve a pedir.
  if (!email) return <Navigate to={portalPath(portal, '/forgot-password')} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSubmitting(true)

    const result = await verifyResetCode(email!, code)

    if ('token' in result) {
      // replace: al volver atrás no tiene sentido un código ya usado.
      navigate(`${portalPath(portal, '/reset-password')}?token=${encodeURIComponent(result.token)}`, { replace: true })
      return
    }

    setError(result.error)
    setCode('')
    setIsSubmitting(false)
    input.current?.focus()
  }

  async function resend() {
    setError('')
    setNotice('')
    setIsResending(true)

    const result = await requestPasswordReset(email!)

    if (result.error) setError(result.error)
    else setNotice('Si la cuenta existe, te enviamos un código nuevo. El anterior ya no sirve.')
    setCode('')
    setIsResending(false)
    input.current?.focus()
  }

  return (
    <AuthLayout section="Recuperar contraseña" title="Revisa tu correo" subtitle={`Si la cuenta existe, enviamos un código de ${CODE_LENGTH} dígitos a ${email}.`}>
      <form onSubmit={submit} className="flex flex-col gap-7">
        <CodeInput ref={input} label="Código de verificación" value={code} onChange={setCode} />
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {notice && <FormAlert tone="success">{notice}</FormAlert>}
        <div className="mt-3 flex flex-col gap-4">
          <PrimaryButton type="submit" disabled={isSubmitting || code.length < CODE_LENGTH}>
            {isSubmitting ? 'Verificando...' : 'Verificar código'}
          </PrimaryButton>
          <BackToLogin />
        </div>
        <p className="text-center text-base text-slate-500">
          ¿No recibiste el código?{' '}
          <button
            type="button"
            className="cursor-pointer py-2 font-semibold text-slate-900 hover:underline focus-visible:outline-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isResending}
            onClick={resend}
          >
            {isResending ? 'Enviando...' : 'Reenviar código'}
          </button>
        </p>
      </form>
    </AuthLayout>
  )
}
