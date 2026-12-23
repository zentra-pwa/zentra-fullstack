import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  icon?: ReactNode
  /** Enlace junto a la etiqueta. */
  labelAction?: ReactNode
  /** Control dentro del campo, a la derecha. */
  trailing?: ReactNode
}

export default function TextField({ label, icon, labelAction, trailing, ...props }: TextFieldProps) {
  const id = useId()

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-base font-semibold text-slate-700">{label}</label>
      </div>
      <div className="flex h-14 items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-slate-400 shadow-xs focus-within:border-tertiary focus-within:ring-2 focus-within:ring-tertiary/30">
        {icon}
        <input
          id={id}
          className="h-full min-w-0 flex-1 [&::-ms-reveal]:hidden bg-transparent text-base text-on-surface outline-none placeholder:text-slate-400 autofill:shadow-[inset_0_0_0_100px_white] autofill:[-webkit-text-fill-color:var(--color-on-surface)]"
          {...props}
        />
        {trailing}
        
      </div>
      <div className='mt-3 flex justify-end '>{labelAction}</div>
    </div>
  )
}
