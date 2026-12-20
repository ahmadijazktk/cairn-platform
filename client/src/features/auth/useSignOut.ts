import { useNavigate } from 'react-router'
import { routes } from '@/config/site'
import { useAuth } from './authContext'

/**
 * Signs out, then shows the home page. Navigating first means a protected page
 * is never re-rendered without a user (which would bounce to sign-in).
 */
export function useSignOut() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  return async () => {
    navigate(routes.home)
    await signOut()
  }
}
