import { useState } from 'react'
import TextField, { type TextFieldProps } from './TextField'
import { Eye, EyeOff } from '@untitledui/icons'

export default function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false)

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
          {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      }
    />
  )
}
