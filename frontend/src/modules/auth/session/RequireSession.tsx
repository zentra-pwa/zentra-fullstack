import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { canEnter, loginPath } from './access'
import { getSessionUser, refreshSession, subscribeSession, type Portal } from './session'

export default function RequireSession({ portal, children }: { portal: Portal; children: ReactNode }) {
  const user = useSyncExternalStore(subscribeSession, getSessionUser)
  const { pathname } = useLocation()

  useEffect(() => {
    if (user === undefined) void refreshSession()
  }, [user])

  if (user === undefined) {
    return <p role="status" className="flex min-h-svh items-center justify-center text-slate-500">Cargando...</p>
  }
  if (!canEnter(user, portal)) return <Navigate to={loginPath(portal)} replace state={{ from: pathname }} />
  return children
}
