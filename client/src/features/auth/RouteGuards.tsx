import { Navigate, Outlet, useLocation } from 'react-router'
import { routes } from '@/config/site'
import { useAuth } from './authContext'

/** Where a guest was heading before being sent to sign in. */
export interface RedirectState {
  from?: { pathname: string; search?: string; hash?: string }
}

/** Shown while the first session check is in flight, so protected pages never flash. */
export function AuthPending() {
  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-ink-muted">
      <span aria-hidden className="size-6 animate-spin rounded-full border-2 border-line-strong border-t-ink" />
      <span className="text-sm">Checking your session…</span>
    </div>
  )
}

/** Pages for signed-in users. Guests go to sign in and come back afterwards. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <AuthPending />
  if (status === 'anonymous') {
    const state: RedirectState = { from: { pathname: location.pathname, search: location.search, hash: location.hash } }
    return <Navigate to={routes.signIn} replace state={state} />
  }
  return <Outlet />
}

/**
 * Sign in, sign up and password recovery. A signed-in user is sent on to where
 * they were going, or to their dashboard.
 */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <AuthPending />
  if (status === 'authenticated') {
    const from = (location.state as RedirectState | null)?.from
    return <Navigate to={from ?? routes.dashboard} replace />
  }
  return <Outlet />
}
