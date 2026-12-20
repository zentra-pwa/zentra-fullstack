import type { ReactNode } from 'react'
import Logo, { Isotype } from '../brand/Logo'

interface ErrorScreenProps {
  /** Lo que se ve en grande: el número del error, una palabra o un icono. */
  code: ReactNode
  title: string
  message: string
  /** Botón para salir de la pantalla. */
  action: ReactNode
}

export default function ErrorScreen({ code, title, message, action }: ErrorScreenProps) {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center overflow-hidden bg-white px-6 py-10 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-64 -right-48 size-[40rem] rounded-full bg-radial from-tertiary-container/30 to-transparent to-70%" />
        <Isotype className="absolute -bottom-40 -left-40 size-[34rem] text-primary/5" />
      </div>

      <Logo />

      <main className="enter flex w-full max-w-md flex-1 flex-col items-center justify-center py-10">
        <div className="bg-linear-to-br from-primary via-primary-container to-tertiary bg-clip-text text-8xl leading-none font-bold tracking-tighter text-transparent sm:text-9xl">
          {code}
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-balance text-primary">{title}</h1>
        <p className="mt-3 text-base leading-relaxed text-balance text-slate-500 sm:text-lg">{message}</p>
        <div className="mt-10 w-full max-w-xs">{action}</div>
      </main>

      <p className="text-sm text-slate-500">
        ¿Necesitas ayuda?{' '}
        <a href="mailto:soporte@zentra.com" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4">
          Contactar soporte IT
        </a>
      </p>
    </div>
  )
}
