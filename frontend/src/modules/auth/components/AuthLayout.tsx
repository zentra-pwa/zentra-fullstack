import type { ReactNode } from 'react'
import Logo, { Isotype } from '../../../app/components/brand/Logo'

interface AuthLayoutProps {
  title: string
  subtitle?: string
  children: ReactNode
}

export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col bg-white lg:flex-row">
      <aside className="relative isolate flex shrink-0 flex-col justify-end lg:sticky lg:top-0 lg:h-svh overflow-hidden bg-linear-to-br from-primary via-primary-container to-tertiary px-6 py-8 text-on-primary lg:w-[46%] lg:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-32 -left-24 size-96 rounded-full bg-tertiary-container/25 blur-3xl" />
          <div className="absolute -right-24 -bottom-32 size-[28rem] rounded-full bg-tertiary-container/30 blur-3xl" />
          <Isotype className="absolute -top-10 -right-16 size-56 text-white/10 lg:top-[8%] lg:-right-32 lg:size-[36rem]" />
        </div>

        <p className="max-w-md text-2xl leading-tight font-semibold tracking-tight lg:text-5xl">
          Menos papeleo, <span className="text-tertiary-container">más control.</span>
        </p>
        <p className="mt-3 max-w-sm text-sm text-on-primary-container lg:mt-5 lg:text-lg">
          Marca tu jornada, solicita permisos y consulta tu historial desde un solo lugar.
        </p>
      </aside>

      <main className="flex flex-1 flex-col px-6 py-8 sm:px-12 lg:py-10">
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
          <div className="flex flex-1 flex-col justify-center py-6">
            <div className="mb-10 flex justify-center">
              <Logo />
            </div>
            <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-primary sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-3 text-center text-base leading-relaxed text-balance wrap-break-word text-slate-500 sm:text-lg">{subtitle}</p>}
            <div className="h-10" />
            {children}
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
  )
}
