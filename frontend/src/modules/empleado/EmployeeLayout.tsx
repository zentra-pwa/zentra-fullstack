import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Isotype, Wordmark } from '../../app/components/brand/Logo'
import { Heading, SupportFooter, type AuthLayoutProps } from '../auth/components/auth-layout-parts'
import { loginPath } from '../auth/session/access'

const slogan = (
  <>
    Menos papeleo, <span className="text-tertiary-container">más control.</span>
  </>
)

/**
 * El portal de empleado lleva su marca arriba, en una barra con el diseño que antes tenía el panel lateral.
 * El contenido va centrado en el espacio que queda; al salir el teclado el viewport se encoge y el contenido sube solo.
 */
export default function EmployeeLayout({ title, subtitle, section, children }: AuthLayoutProps) {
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
