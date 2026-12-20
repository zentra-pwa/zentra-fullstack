import type { ReactNode } from 'react'

export interface AuthLayoutProps {
  title: string
  subtitle?: string
  /** En móvil, las pantallas que no son el inicio de sesión llevan una barra compacta con este nombre y la flecha de volver. */
  section?: string
  children: ReactNode
}


export function Heading({ title, subtitle }: Pick<AuthLayoutProps, 'title' | 'subtitle'>) {
  return (
    <div className="enter">
      <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-primary sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-3 text-center text-base leading-relaxed text-balance wrap-break-word text-slate-500 sm:text-lg">{subtitle}</p>}
    </div>
  )
}

export function SupportFooter() {
  return (
    <footer className="border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
      ¿Necesitas ayuda para ingresar?{' '}
      <a href="mailto:soporte@zentra.com" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4">
        Contactar soporte IT
      </a>
    </footer>
  )
}
