import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import Logo, { Isotype, Wordmark } from '../../../app/components/brand/Logo'
import { loginPath, portalOf } from '../session/access'

interface AuthLayoutProps {
  title: string
  subtitle?: string
  /** En móvil, las pantallas que no son el inicio de sesión llevan una barra compacta con este nombre y la flecha de volver. */
  section?: string
  children: ReactNode
}

const slogan = (
  <>
    Menos papeleo, <span className="text-tertiary-container">más control.</span>
  </>
)

function Heading({ title, subtitle }: Pick<AuthLayoutProps, 'title' | 'subtitle'>) {
  return (
    <div className="enter">
      <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-primary sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-3 text-center text-base leading-relaxed text-balance wrap-break-word text-slate-500 sm:text-lg">{subtitle}</p>}
    </div>
  )
}

function SupportFooter() {
  return (
    <footer className="border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
      ¿Necesitas ayuda para ingresar?{' '}
      <a href="mailto:soporte@zentra.com" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4">
        Contactar soporte IT
      </a>
    </footer>
  )
}

/** El backoffice va sobre un marco azul marino con el formulario en una tarjeta blanca. */
function BackofficeLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col bg-primary p-3 sm:p-8">
      <main className="flex flex-1 flex-col rounded-[2.25rem] bg-white px-6 py-8 shadow-2xl sm:px-12 lg:py-8">
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
          <div className="flex flex-1 flex-col justify-center py-3">
            {/* Marca arriba y separada del contenido: logo y eslogan. */}
            <div className="mb-10 flex flex-col items-center gap-3 sm:mb-12">
              <Logo className="h-14" />
              <p className="text-center text-[0.6875rem] font-semibold tracking-[0.18em] text-slate-400 uppercase max-sm:hidden">
                Control de asistencia y gestión de RRHH
              </p>
            </div>
            <Heading title={title} subtitle={subtitle} />
            <div className="h-8" />
            <div className="enter delay-75">{children}</div>
          </div>
          <SupportFooter />
        </div>
      </main>
    </div>
  )
}

/**
 * El portal de empleado lleva su marca arriba, en una barra con el diseño que antes tenía el panel lateral.
 * El contenido va centrado en el espacio que queda; al salir el teclado el viewport se encoge y el contenido sube solo.
 */
function EmployeeLayout({ title, subtitle, section, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className={`relative isolate overflow-hidden rounded-b-[2rem] bg-primary text-on-primary sm:rounded-b-[2.5rem]
        ${section ? 'px-5 pt-6 pb-16 sm:px-12 sm:py-7 lg:px-16' : 'px-6 pt-10 pb-12 sm:px-12 sm:py-7 lg:px-16 [@media(max-height:40rem)]:pt-5 [@media(max-height:40rem)]:pb-7'}`}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-32 -left-24 size-96 rounded-full bg-tertiary-container/5 blur-3xl" />
          <div className="absolute -right-24 -bottom-32 size-[28rem] rounded-full bg-tertiary-container/5 blur-3xl" />
          <Isotype className="absolute -top-10 -right-12 size-56 text-white/5 sm:-top-16 sm:-right-8 sm:size-72 lg:-right-16" />
        </div>

        {section && (
          <div className="flex items-center gap-3 sm:hidden">
            <Link to={loginPath('empleado')} aria-label="Volver al inicio de sesión" className="-ml-1 flex size-9 items-center justify-center rounded-full">
              <ChevronLeft className="size-6" strokeWidth={2} aria-hidden="true" />
            </Link>
            <p className="text-lg font-semibold tracking-tight">{section}</p>
          </div>
        )}

        {/* Caja del isotipo a la izquierda; la palabra y el eslogan, apilados a su derecha. Si la pantalla es baja (teclado abierto), todo se encoge. */}
        <div className={`items-center gap-4 ${section ? 'hidden sm:flex' : 'flex'}`}>
          <span className="flex size-20 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/10 sm:size-14 sm:rounded-2xl [@media(max-height:40rem)]:size-14 [@media(max-height:40rem)]:rounded-2xl">
            <Isotype className="size-10 text-white sm:size-7 [@media(max-height:40rem)]:size-7" />
          </span>
          <div className="flex flex-col gap-1">
            <Wordmark className="self-start h-8 w-auto text-white sm:h-6 [@media(max-height:40rem)]:h-6" />
            <p className="text-base font-medium text-on-primary-container sm:text-sm">{slogan}</p>
          </div>
        </div>
      </header>

      <main className={`flex flex-1 flex-col px-4 pb-6 sm:px-12 ${section ? 'max-sm:relative max-sm:z-10 max-sm:-mt-10' : ''}`}>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
          <div className="flex flex-1 flex-col justify-center py-6">
            <div className={section ? 'max-sm:rounded-3xl max-sm:border max-sm:border-slate-200 max-sm:bg-white max-sm:p-5 max-sm:shadow-sm' : ''}>
              <Heading title={title} subtitle={subtitle} />
              <div className="h-8 sm:h-10 [@media(max-height:40rem)]:h-5" />
              <div className="enter delay-75">{children}</div>
            </div>
          </div>
          <SupportFooter />
        </div>
      </main>
    </div>
  )
}

export default function AuthLayout(props: AuthLayoutProps) {
  return portalOf(useLocation().pathname) === 'backoffice' ? <BackofficeLayout {...props} /> : <EmployeeLayout {...props} />
}
