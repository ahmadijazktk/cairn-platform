import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { AuthProvider } from '@/features/auth/AuthProvider'

/**
 * Scrolls to the hash target on navigation (e.g. "/#discover"), otherwise to the top.
 * Changes to the query string alone (filters on the same page) keep the scroll position.
 */
function useScrollOnNavigate() {
  const { pathname, hash, search, key } = useLocation()
  const previous = useRef({ pathname, hash, search })

  useEffect(() => {
    const last = previous.current
    previous.current = { pathname, hash, search }
    if (last.pathname === pathname && last.hash === hash && last.search !== search) return

    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (target) {
        target.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash, search, key])
}

/** Shared by the public site and the signed-in app: who is signed in, and scroll behaviour. */
export function AppRoot() {
  useScrollOnNavigate()
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
