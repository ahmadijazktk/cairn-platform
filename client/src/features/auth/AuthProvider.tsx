import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError, SESSION_EXPIRED_EVENT } from '@/lib/api'
import { AuthContext, type AuthContextValue, type AuthStatus, type SignUpInput } from './authContext'
import type { User, UserResponse } from './types'

/**
 * Holds who is signed in. On load it asks the server (the session lives in an
 * HTTP-only cookie the page cannot read), so a refresh keeps the user signed in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const setUser = useCallback((next: User) => {
    setUserState(next)
    setStatus('authenticated')
  }, [])

  const clearUser = useCallback(() => {
    setUserState(null)
    setStatus('anonymous')
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    api<UserResponse>('/auth/me', { signal: controller.signal })
      .then(({ user }) => setUser(user))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        // Signed out, or the API is unreachable: either way, nobody is signed in on this page.
        if (!(error instanceof ApiError)) console.error(error)
        clearUser()
      })
    return () => controller.abort()
  }, [setUser, clearUser])

  // Any request that finds the session revoked or expired returns the app to signed-out.
  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, clearUser)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, clearUser)
  }, [clearUser])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      setUser,
      signIn: async (email, password) => {
        const { user } = await api<UserResponse>('/auth/login', { method: 'POST', body: { email, password } })
        setUser(user)
        return user
      },
      signUp: async (input: SignUpInput) => {
        const { user } = await api<UserResponse>('/auth/register', { method: 'POST', body: input })
        setUser(user)
        return user
      },
      signOut: async () => {
        try {
          await api('/auth/logout', { method: 'POST' })
        } finally {
          clearUser()
        }
      },
    }),
    [status, user, setUser, clearUser],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
