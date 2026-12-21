import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router'
import { SetPasswordPage } from './modules/auth/set-password/SetPasswordPage'
import { ForgotPasswordPage } from './modules/auth/forgot-password/ForgotPasswordPage'
import DesktopOnly from './modules/auth/session/DesktopOnly'
import RequireSession from './modules/auth/session/RequireSession'
import { EmployeeHome } from './modules/empleado/EmployeeHome'
import { BackofficeHome } from './modules/rrhh/BackofficeHome'
import { LoginPage } from './modules/auth/login/LoginPage'
import { VerifyCodePage } from './modules/auth/verify-code/VerifyCodePage'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

// El backoffice solo se abre desde computadora; antes que nada, para no pedir sesión en vano.
const backoffice = (screen: ReactNode) => <DesktopOnly>{screen}</DesktopOnly>

const screens: RouteObject[] = [
  { path: '/', element: <RequireSession portal="empleado"><EmployeeHome /></RequireSession> },
  // Cada login lleva su `key` para no arrastrar lo escrito al pasar de un portal a otro.
  { path: '/login', element: <LoginPage key="empleado" /> },
  { path: '/backoffice', element: backoffice(<RequireSession portal="backoffice"><BackofficeHome /></RequireSession>) },
  { path: '/backoffice/login', element: backoffice(<LoginPage key="backoffice" />) },
  { path: '/backoffice/forgot-password', element: backoffice(<ForgotPasswordPage key="backoffice" />) },
  { path: '/backoffice/verify-code', element: backoffice(<VerifyCodePage key="backoffice" />) },
  { path: '/backoffice/reset-password', element: backoffice(<SetPasswordPage key="backoffice" action="reset" />) },
  { path: '/activate-account', element: <SetPasswordPage action="activate" /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/verify-code', element: <VerifyCodePage /> },
  { path: '/reset-password', element: <SetPasswordPage action="reset" /> },
  { path: '*', element: <NotFoundPage /> },
]

export const routes: RouteObject[] = screens.map((route) => ({ ...route, errorElement: <RouteErrorPage /> }))
