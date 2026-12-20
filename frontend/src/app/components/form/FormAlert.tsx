import type { ReactNode } from 'react'

const tones = {
  error: 'bg-error-container text-on-error-container',
  success: 'bg-primary-fixed text-on-primary-fixed',
}

export default function FormAlert({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`enter rounded-xl px-4 py-3 text-sm font-medium ${tones[tone]}`}>
      {children}
    </p>
  )
}
