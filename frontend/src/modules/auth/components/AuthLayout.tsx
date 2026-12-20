import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import Logo, { Isotype } from '../../../app/components/brand/Logo'
import { portalOf } from '../session/access'

interface AuthLayoutProps {
  title: string
  subtitle?: string
  children: ReactNode
}

const slogan = (
  <>
    Menos papeleo, <span className="text-tertiary-container">más control.</span>
  </>
)

/**
 * Los dos portales comparten la estructura, para que cada elemento caiga en el mismo sitio;
 * cambia el aspecto. El backoffice va sobre un marco azul marino con el formulario en una tarjeta.
 */
export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const isBackoffice = portalOf(useLocation().pathname) === 'backoffice'

  return (
    <div className={`flex min-h-svh flex-col lg:flex-row ${isBackoffice ? 'relative isolate overflow-clip bg-primary' : 'bg-white'}`}>
      {isBackoffice && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -bottom-72 -left-64 size-[56rem] rounded-full bg-radial from-tertiary via-tertiary/40 to-transparent to-70%" />
          <Isotype className="absolute top-[10%] -left-40 size-[34rem] text-white/5" />
        </div>
      )}

      <aside className={`shrink-0 flex-col justify-end text-on-primary lg:sticky lg:top-0 lg:h-svh lg:w-[46%] lg:p-14 ${isBackoffice
        ? 'hidden lg:flex'
        : 'relative isolate flex overflow-hidden bg-linear-to-br from-primary via-primary-container to-tertiary px-6 py-8'}`}>
        {!isBackoffice && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-32 -left-24 size-96 rounded-full bg-tertiary-container/25 blur-3xl" />
            <div className="absolute -right-24 -bottom-32 size-[28rem] rounded-full bg-tertiary-container/30 blur-3xl" />
            <Isotype className="absolute -top-10 -right-16 size-56 text-white/10 lg:top-[8%] lg:-right-32 lg:size-[36rem]" />
          </div>
        )}

        <p className="max-w-md text-2xl leading-tight font-semibold tracking-tight lg:text-5xl">{slogan}</p>
        <p className="mt-3 max-w-sm text-sm text-on-primary-container lg:mt-5 lg:text-lg">
          {isBackoffice
            ? 'Gestiona empleados, solicitudes y asistencia desde un solo lugar.'
            : 'Marca tu jornada, solicita permisos y consulta tu historial desde un solo lugar.'}
        </p>
      </aside>

      {/* En el backoffice, la tarjeta empieza donde el blanco del empleado y sus rellenos colocan el contenido igual. */}
      <div className={`flex flex-1 ${isBackoffice ? 'p-3 sm:p-8 lg:pl-0' : ''}`}>
        <main className={`flex flex-1 flex-col px-6 py-8 ${isBackoffice
          ? 'rounded-[2.25rem] bg-white shadow-2xl sm:px-4 lg:pt-2 lg:pr-4 lg:pb-12 lg:pl-12'
          : 'sm:px-12 lg:pt-10 lg:pb-20'}`}>
          <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-center py-6">
              <div className="relative mb-10 flex justify-center">
                <Logo />
                {isBackoffice && (
                  // Va sobre el margen del logo para no desplazar el título ni el formulario.
                  <p className="absolute inset-x-0 top-full mt-2 text-center text-xs font-bold tracking-[0.15em] whitespace-nowrap text-slate-500 uppercase max-sm:hidden">
                    Control de asistencia y gestión de RRHH
                  </p>
                )}
              </div>
              <div className="enter">
                <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-primary sm:text-4xl">{title}</h1>
                {subtitle && <p className="mt-3 text-center text-base leading-relaxed text-balance wrap-break-word text-slate-500 sm:text-lg">{subtitle}</p>}
              </div>
              <div className="h-10" />
              <div className="enter delay-75">{children}</div>
            </div>

            <footer className="border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
              ¿Necesitas ayuda para ingresar?{' '}
              <a href="mailto:soporte@zentra.com" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4">
                Contactar soporte IT
              </a>
            </footer>
          </div>
        </main>
      </div>
    </div>
  )
}
