import { createContext, useContext } from 'react'
import type { User } from './types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface SignUpInput {
  fullName: string
  email: string
  password: string
  confirmPassword: string
  careerPath: string
}

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  signIn: (email: string, password: string) => Promise<User>
  signUp: (input: SignUpInput) => Promise<User>
  signOut: () => Promise<void>
  /** Replaces the cached user after a profile change. */
  setUser: (user: User) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** The signed-in user, for components that only render behind <RequireAuth>. */
export function useCurrentUser() {
  const { user } = useAuth()
  if (!user) throw new Error('useCurrentUser must be used behind <RequireAuth>')
  return user
}
