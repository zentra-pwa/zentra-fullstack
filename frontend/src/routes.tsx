import type { RouteObject } from 'react-router'
import { AccountActionPage } from './AccountActionPage'
import App from './App'
import { NotFoundPage } from './NotFoundPage'

export const routes: RouteObject[] = [
  { path: '/', element: <App /> },
  { path: '/activate-account', element: <AccountActionPage action="activate" /> },
  { path: '/forgot-password', element: <AccountActionPage action="forgot-password" /> },
  { path: '/reset-password', element: <AccountActionPage action="reset-password" /> },
  { path: '*', element: <NotFoundPage /> },
]
