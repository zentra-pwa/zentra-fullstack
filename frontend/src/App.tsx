import { useState } from 'react'
//import { AccountActionPage } from './AccountActionPage'
import PrimaryButton from './app/components/button/PrimaryButton'

function App() {
  const [count, setCount] = useState(0)
  const accountActionByPath: Record<string, 'activate' | 'forgot-password' | 'reset-password'> = {
    '/activate-account': 'activate',
    '/forgot-password': 'forgot-password',
    '/reset-password': 'reset-password',
  }
  const accountAction = accountActionByPath[window.location.pathname]

 // if (accountAction) return <AccountActionPage action={accountAction} />

  return (
    <>
      <div>
        <PrimaryButton type="submit">Iniciar sesión</PrimaryButton>
      </div>
    </>
  )
}

export default App
