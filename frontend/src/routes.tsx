import type { RouteObject } from 'react-router'
import { SetPasswordPage } from './modules/auth/set-password/SetPasswordPage'
import { ForgotPasswordPage } from './modules/auth/forgot-password/ForgotPasswordPage'
import RequireSession from './modules/auth/session/RequireSession'
import { HomePage } from './modules/home/HomePage'
import { LoginPage } from './modules/auth/login/LoginPage'
import { VerifyCodePage } from './modules/auth/verify-code/VerifyCodePage'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

const screens: RouteObject[] = [
  { path: '/', element: <RequireSession portal="empleado"><HomePage portal="empleado" /></RequireSession> },
  // Cada login lleva su `key` para no arrastrar lo escrito al pasar de un portal a otro.
  { path: '/login', element: <LoginPage key="empleado" /> },
  { path: '/backoffice', element: <RequireSession portal="backoffice"><HomePage portal="backoffice" /></RequireSession> },
  { path: '/backoffice/login', element: <LoginPage key="backoffice" /> },
  { path: '/backoffice/forgot-password', element: <ForgotPasswordPage key="backoffice" /> },
  { path: '/backoffice/verify-code', element: <VerifyCodePage key="backoffice" /> },
  { path: '/backoffice/reset-password', element: <SetPasswordPage key="backoffice" action="reset" /> },
  { path: '/activate-account', element: <SetPasswordPage action="activate" /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/verify-code', element: <VerifyCodePage /> },
  { path: '/reset-password', element: <SetPasswordPage action="reset" /> },
  { path: '*', element: <NotFoundPage /> },
]

export const routes: RouteObject[] = screens.map((route) => ({ ...route, errorElement: <RouteErrorPage /> }))
