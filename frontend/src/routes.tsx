import type { RouteObject } from 'react-router'
import { SetPasswordPage } from './modules/auth/set-password/SetPasswordPage'
import { ForgotPasswordPage } from './modules/auth/forgot-password/ForgotPasswordPage'
import App from './App'
import { LoginPage } from './modules/auth/login/LoginPage'
import { VerifyCodePage } from './modules/auth/verify-code/VerifyCodePage'
import { NotFoundPage } from './NotFoundPage'

export const routes: RouteObject[] = [
  { path: '/', element: <App /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/activate-account', element: <SetPasswordPage action="activate" /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/verify-code', element: <VerifyCodePage /> },
  { path: '/reset-password', element: <SetPasswordPage action="reset" /> },
  { path: '*', element: <NotFoundPage /> },
]
