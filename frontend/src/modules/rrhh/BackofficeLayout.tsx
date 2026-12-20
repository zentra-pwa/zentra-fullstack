import Logo from '../../app/components/brand/Logo'
import { Heading, SupportFooter, type AuthLayoutProps } from '../auth/components/auth-layout-parts'

/** El backoffice va sobre un marco azul marino con el formulario en una tarjeta blanca. */
export default function BackofficeLayout({ title, subtitle, children }: AuthLayoutProps) {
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
