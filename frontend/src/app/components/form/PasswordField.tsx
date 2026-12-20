import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import TextField, { type TextFieldProps } from './TextField'

export default function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className="cursor-pointer rounded-sm hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-tertiary"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      }
    />
  )
}
