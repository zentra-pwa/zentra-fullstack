import { Check, CircleCheck, Lock, Unlink } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { isPasswordValid, MIN_PASSWORD_LENGTH, passwordChecks } from './password-policy'
import { setPasswordWithToken, type PasswordAction } from './set-password'
import AuthLayout from '../components/AuthLayout'
import BackToLogin from '../components/BackToLogin'
import { portalPath } from '../session/access'
import { usePortal } from '../session/usePortal'
import { primaryButtonClass } from '../../../app/components/button/button-styles'
import { PrimaryButton } from '../../../app/components/button/PrimaryButton'
import FormAlert from '../../../app/components/form/FormAlert'
import PasswordField from '../../../app/components/form/PasswordField'

const COPY = {
  activate: {
    section: 'Activar cuenta',
    title: 'Activa tu cuenta',
    subtitle: 'Crea tu contraseña para empezar a usar Zentra.',
    submit: 'Activar cuenta',
    doneTitle: 'Cuenta activada',
    doneHeading: 'Todo listo',
    doneMessage: 'Ya puedes iniciar sesión en Zentra con tu correo y tu contraseña nueva.',
    noToken: 'Abre el enlace del correo de invitación. Si ya no funciona, pide a RR. HH. que te envíe otro.',
  },
  reset: {
    section: 'Recuperar contraseña',
    title: 'Nueva contraseña',
    subtitle: 'Elige una que no hayas usado en esta cuenta.',
    submit: 'Guardar contraseña',
    doneTitle: 'Contraseña actualizada',
    doneHeading: 'Cambio realizado',
    doneMessage: 'Ya puedes iniciar sesión en Zentra con tu contraseña nueva.',
    noToken: 'Pide un código nuevo para cambiar tu contraseña.',
  },
}

const stateClass = 'flex flex-col gap-8'
const iconProps = { strokeWidth: 1.5, 'aria-hidden': true } as const

const NOTICE_TONES = {
  success: { box: 'border-emerald-100 bg-emerald-50/60', icon: 'bg-emerald-100 text-emerald-700' },
  neutral: { box: 'border-slate-200 bg-slate-50', icon: 'bg-primary-fixed text-primary' },
}

function Notice({ tone, icon, title, children }: {
  tone: keyof typeof NOTICE_TONES
  icon: ReactNode
  title: string
  children: string
}) {
  return (
    <div className={`flex items-start gap-4 rounded-2xl border p-5 ${NOTICE_TONES[tone].box}`}>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${NOTICE_TONES[tone].icon}`}>{icon}</span>
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-primary">{title}</h2>
        <p className="text-sm leading-relaxed text-slate-600">{children}</p>
      </div>
    </div>
  )
}

function Requirement({ met, children }: { met: boolean; children: string }) {
  return (
    <li className={`flex items-center gap-3 transition-colors duration-150 ${met ? 'text-tertiary' : 'text-slate-500'}`}>
      <span className={`flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${met ? 'bg-tertiary text-white' : 'bg-slate-200 text-slate-400'}`}>
        <Check className="size-3" strokeWidth={2.5} aria-hidden />
      </span>
      {children}
      <span className="sr-only">{met ? ': cumplido' : ': pendiente'}</span>
    </li>
  )
}

export function SetPasswordPage({ action }: { action: PasswordAction }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const portal = usePortal()
  const [token] = useState(() => searchParams.get('token'))
  const copy = COPY[action]
  const checks = passwordChecks(password)

  // Quita el token de la URL sin salir de la pantalla ni dejarlo en el historial.
  useEffect(() => {
    if (token) navigate({ search: '' }, { replace: true })
  }, [token, navigate])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return
    setError('')

    if (!isPasswordValid(password)) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres, una mayúscula y un número, sin ser una secuencia ni una contraseña común, y no exceder 72 bytes UTF-8.`)
      return
    }

    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setIsSubmitting(true)
    const result = await setPasswordWithToken(action, token, password)
    if (result.error) setError(result.error)
    else setIsDone(true)
    setIsSubmitting(false)
  }

  if (isDone) {
    return (
      <AuthLayout key="done" section={copy.section} title={copy.doneTitle}>
        <div role="status" className={stateClass}>
          <div className="flex flex-col gap-4">
            <Notice tone="success" icon={<CircleCheck className="size-6" {...iconProps} />} title={copy.doneHeading}>
              {copy.doneMessage}
            </Notice>
            {action === 'reset' && (
              <Notice tone="neutral" icon={<Lock className="size-6" {...iconProps} />} title="Sesiones cerradas">
                Por seguridad, cerramos las sesiones abiertas en tus dispositivos y navegadores.
              </Notice>
            )}
          </div>
          <Link to={portalPath(portal, '/login')} className={primaryButtonClass}>Iniciar sesión</Link>
        </div>
      </AuthLayout>
    )
  }

  if (!token) {
    return (
      <AuthLayout section={copy.section} title="Enlace no disponible" subtitle={copy.noToken}>
        <div className={stateClass}>
          <span className="flex size-16 items-center justify-center self-center rounded-2xl bg-error-container text-on-error-container">
            <Unlink className="size-8" {...iconProps} />
          </span>
          <div className="flex flex-col gap-4">
            {action === 'reset' && <Link to={portalPath(portal, '/forgot-password')} className={primaryButtonClass}>Pedir un código nuevo</Link>}
            <BackToLogin />
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout section={copy.section} title={copy.title} subtitle={copy.subtitle}>
      <form onSubmit={submit} className="flex flex-col gap-7">
        <PasswordField
          label="Contraseña nueva"
          icon={<Lock className="size-5" {...iconProps} />}
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordField
          label="Confirma la contraseña"
          icon={<Lock className="size-5" {...iconProps} />}
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        <ul className="flex flex-col gap-3 rounded-xl bg-slate-50 p-5 text-sm">
          <Requirement met={checks.length}>{`Al menos ${MIN_PASSWORD_LENGTH} caracteres`}</Requirement>
          <Requirement met={checks.uppercase}>Una letra mayúscula</Requirement>
          <Requirement met={checks.number}>Un número</Requirement>
          <Requirement met={checks.notObvious}>No es una secuencia ni una contraseña común</Requirement>
          <Requirement met={confirmation !== '' && password === confirmation}>Las dos contraseñas coinciden</Requirement>
        </ul>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="mt-3 flex flex-col gap-4">
          <PrimaryButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Enviando...' : copy.submit}
          </PrimaryButton>
          <BackToLogin />
        </div>
        {action === 'reset' && error && (
          <Link to={portalPath(portal, '/forgot-password')} className="self-center py-2 text-base font-semibold text-tertiary hover:underline">Pedir un código nuevo</Link>
        )}
      </form>
    </AuthLayout>
  )
}
