import { useState } from 'react'
import { AccountActionPage } from './AccountActionPage'
import PrimaryButton from './app/components-ui/button/PrimaryButton'
import CancelButton from './app/components-ui/button/cancel-button'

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
