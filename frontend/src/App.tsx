import { useState } from 'react'
import PrimaryButton from './app/components/button/PrimaryButton'
import CancelButton from './app/components/button/cancel-button'

function App() {
  
  const [count, setCount] = useState(0)
  return (
    <>
      <div>
        <div>
          <PrimaryButton type="submit">Iniciar sesión</PrimaryButton>
        </div>
        
        <div>
          <CancelButton type="submit">Cancelar</CancelButton>

        </div>
        
      </div>

      <div> 
         <button
          type="button"
          className="counter"
          onClick={() => setCount((count) => count + 1)}
        >
          Count is {count}
        </button>
      </div>

    </>
  )
}

export default App
