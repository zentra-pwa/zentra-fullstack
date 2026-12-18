import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import './AccountActionPage.css'

type AccountAction = 'activate' | 'forgot-password' | 'reset-password'

interface ApiErrorBody {
  error?: {
    message?: string
  }
}

interface AccountActionPageProps {
  action: AccountAction
}

const requestAcceptedMessage =
  'Si la cuenta existe, recibirás instrucciones para restablecer la contraseña.'

function isPasswordValid(password: string): boolean {
  return [...password].length >= 12 && new TextEncoder().encode(password).length <= 72
}

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json() as ApiErrorBody
    return body.error?.message ?? 'No se pudo completar la solicitud.'
  } catch {
    return 'No se pudo completar la solicitud.'
  }
}

export function AccountActionPage({ action }: AccountActionPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [token] = useState(() => searchParams.get('token'))

  // Quita el token de la URL sin salir de la pantalla ni dejarlo en el historial.
  useEffect(() => {
    if (token) navigate({ search: '' }, { replace: true })
  }, [token, navigate])

  const isForgotPassword = action === 'forgot-password'
  const title = action === 'activate'
    ? 'Activa tu cuenta'
    : isForgotPassword
      ? 'Restablece tu contraseña'
      : 'Elige una contraseña nueva'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (action === 'activate' && !token) {
      setError('El enlace de activación no contiene un token.')
      return
    }

    if (action === 'reset-password' && !token) {
      setError('El enlace de restablecimiento no contiene un token.')
      return
    }

    if (!isForgotPassword) {
      if (!isPasswordValid(password)) {
        setError('La contraseña debe tener al menos 12 caracteres y no exceder 72 bytes UTF-8.')
        return
      }

      if (password !== confirmation) {
        setError('Las contraseñas no coinciden.')
        return
      }
    }

    const path = action === 'activate'
      ? '/api/auth/activation/confirm'
      : action === 'forgot-password'
        ? '/api/auth/password/forgot'
        : '/api/auth/password/reset'
    const payload = isForgotPassword
      ? { email }
      : { token, password }

    setIsSubmitting(true)

    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        setError(await getErrorMessage(response))
        return
      }

      setMessage(isForgotPassword
        ? requestAcceptedMessage
        : action === 'activate'
          ? 'Tu cuenta quedó activada. Ya puedes iniciar sesión.'
          : 'Tu contraseña fue actualizada. Ya puedes iniciar sesión.')
    } catch {
      setError('No se pudo conectar con el servidor. Inténtalo de nuevo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="account-action">
      <Link className="account-action__brand" to="/">Zentra</Link>
      <section className="account-action__card">
        <h1>{title}</h1>
        <p className="account-action__intro">
          {isForgotPassword
            ? 'Escribe el correo asociado a tu cuenta y te enviaremos un enlace si está registrado.'
            : action === 'activate'
              ? 'Define una contraseña para terminar de activar tu cuenta.'
              : 'Define una contraseña nueva para recuperar el acceso.'}
        </p>

        <form onSubmit={submit}>
          {isForgotPassword ? (
            <label>
              Correo electrónico
              <input
                autoComplete="email"
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
          ) : (
            <>
              <label>
                Contraseña nueva
                <input
                  autoComplete="new-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
              <label>
                Confirma la contraseña
                <input
                  autoComplete="new-password"
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                  type="password"
                  value={confirmation}
                />
              </label>
              <p className="account-action__hint">
                Usa al menos 12 caracteres. El límite es 72 bytes UTF-8.
              </p>
            </>
          )}

          {error && <p className="account-action__feedback account-action__feedback--error" role="alert">{error}</p>}
          {message && <p className="account-action__feedback" role="status">{message}</p>}

          <button disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Enviando...' : isForgotPassword ? 'Enviar enlace' : 'Guardar contraseña'}
          </button>
        </form>

        {action !== 'forgot-password' && (
          <Link className="account-action__secondary" to="/forgot-password">
            ¿Olvidaste tu contraseña?
          </Link>
        )}
      </section>
    </main>
  )
}
