import { useState } from 'react'
import {PrimaryButton} from './app/components/button/PrimaryButton'
import {SecondaryButton} from './app/components/button/cancel-button'
import  {HeaderNavigationSimpleDemo}  from './app/components/header/header-employee'
import { ClockFastForward, LogIn01, ArrowRight, Umbrella03 } from "@untitledui/icons";
import { JornadaCard } from './app/components/cards/cards'


function App() {
  
  const [count, setCount] = useState(0)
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
        />
      </div>

      <div>
        <JornadaCard
          etiqueta="vacaciones disponibles  "
          titulo="dias"
          subtitulo="Periodo 2024"
          icon={{cuadrito: Umbrella03}}
    
        />
      </div>
          

    </>
  )
}

export default App
