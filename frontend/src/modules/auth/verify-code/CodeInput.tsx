import { useId, type Ref } from 'react'
import { CODE_LENGTH, toCode } from './verify-code'

interface CodeInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLInputElement>
}

/** Seis casillas dibujadas sobre un único campo: pegar, borrar y autocompletar funcionan solos. */
export default function CodeInput({ label, value, onChange, ref }: CodeInputProps) {
  const id = useId()
  const active = Math.min(value.length, CODE_LENGTH - 1)

  return (
    <div>
      <label htmlFor={id} className="mb-3 block text-base font-semibold text-slate-700">{label}</label>
      <div className="group relative">
        <div aria-hidden="true" className="grid grid-cols-6 gap-2 sm:gap-3">
          {Array.from({ length: CODE_LENGTH }, (_, index) => (
            <span
              key={index}
              className={`flex h-16 items-center justify-center rounded-xl border bg-slate-50 text-2xl font-bold text-on-surface ${value[index] ? 'border-slate-300' : 'border-slate-200'} ${index === active ? 'group-focus-within:border-tertiary group-focus-within:ring-2 group-focus-within:ring-tertiary/30' : ''}`}
            >
              {value[index]}
            </span>
          ))}
        </div>
        <input
          id={id}
          ref={ref}
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          className="absolute inset-0 w-full cursor-text opacity-0"
          value={value}
          onChange={(event) => onChange(toCode(event.target.value))}
          // El cursor no se ve: se mantiene al final para que escribir y borrar sean previsibles.
          onSelect={(event) => event.currentTarget.setSelectionRange(value.length, value.length)}
        />
      </div>
    </div>
  )
}
