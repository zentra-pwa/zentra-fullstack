import { useState } from 'react'
import { AccountActionPage } from './AccountActionPage'
import {PrimaryButton} from './app/components/button/PrimaryButton'
import {SecondaryButton} from './app/components/button/cancel-button'
import  {HeaderNavigationSimpleDemo}  from './app/components/header/header-employee'
import { ClockFastForward, LogIn01, ArrowRight, Umbrella03 } from "@untitledui/icons";
import { JornadaCard } from './app/components/cards/cards'


function App() {
  
  const [count, setCount] = useState(0)
  const accountActionByPath: Record<string, 'activate' | 'forgot-password' | 'reset-password'> = {
    '/activate-account': 'activate',
    '/forgot-password': 'forgot-password',
    '/reset-password': 'reset-password',
  }

  const accountAction = accountActionByPath[window.location.pathname]

  if (accountAction) return <AccountActionPage action={accountAction} />

  return (
    <>
      <div>
        <HeaderNavigationSimpleDemo />
        <PrimaryButton titulo="Registrar entrada" icon = {ArrowRight} />
        <SecondaryButton titulo="Cancelar"/> 
       
      </div>
      <div>
        <JornadaCard
          etiqueta="MI JORNADA DE HOY"
          titulo="00h 00 min"
          subtitulo={
            <>
              Entrada:{' '}
              <strong className="font-semibold text-slate-700 tracking-wider">
                ----
              </strong>
            </>
          }
          icon={{cuadrito: ClockFastForward, subtitulo: LogIn01, boton: ArrowRight}}
          boton="Registrar entrada"
          onBotonClick={() => console.log('Registrar entrada')}
          onSecundarioClick={() => console.log('Ver regla de turno')}
        />
      </div>

      <div>
        <JornadaCard
          etiqueta="vacaciones disponibles  "
          titulo="dias"
          subtitulo={
            <>
              Entrada:{' '}
              <strong className="font-semibold text-slate-700 tracking-wider">
                ----
              </strong>
            </>
          }
          icon={{cuadrito: Umbrella03}}
      
        />
      </div>
          

    </>
  )
}

export default App
