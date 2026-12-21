import Logo from '../../app/components/brand/Logo'
import LogoutButton from '../auth/session/LogoutButton'

/** Inicio provisional de este portal, hasta que existan sus pantallas. */
export function BackofficeHome() {
  return (
    <main className="enter flex min-h-svh flex-col items-center justify-center gap-6 bg-white px-6 text-center">
      <Logo />
      <h1 className="text-3xl font-bold tracking-tight text-primary">Backoffice de RR. HH.</h1>
      <p className="text-slate-500">Estamos construyendo esta pantalla.</p>
      <LogoutButton />
    </main>
  )
}
