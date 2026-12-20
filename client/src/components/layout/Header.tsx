import { ArrowRight, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { Avatar } from '@/components/ui/Avatar'
import { Button, ButtonLink } from '@/components/ui/Button'
import { primaryNav, routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import { useSignOut } from '@/features/auth/useSignOut'
import { cn } from '@/lib/cn'
import { NavItemLink } from './NavItemLink'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

const DESKTOP_QUERY = '(min-width: 62rem)'

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const { status, user } = useAuth()
  const signOut = useSignOut()

  // Close the mobile menu whenever navigation happens.
  const [lastKey, setLastKey] = useState(location.key)
  if (lastKey !== location.key) {
    setLastKey(location.key)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return

    const desktop = window.matchMedia(DESKTOP_QUERY)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    desktop.addEventListener('change', onBreakpoint)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      desktop.removeEventListener('change', onBreakpoint)
    }
  }, [menuOpen])

  return (
    <header className="sticky top-2 z-40 px-2 pt-2 sm:top-3 sm:px-4 sm:pt-4">
      <div className="relative mx-auto max-w-[70rem]">
        <div className="flex h-14 items-center justify-between gap-4 rounded-2xl bg-surface/90 pr-2 pl-4 shadow-float ring-1 ring-line backdrop-blur-md lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <Logo />

          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-0.5">
              {primaryNav.map((item) => (
                <li key={item.to}>
                  <NavItemLink
                    item={item}
                    className="rounded-full px-3.5 py-2 text-sm text-ink-muted transition-colors duration-150 hover:bg-ink/5 hover:text-ink"
                    activeClassName="bg-ink/5 text-ink!"
                  />
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center justify-end gap-1.5">
            <ThemeToggle />
            {status === 'loading' ? (
              // Holds the space while the session is checked, so the header doesn't jump.
              <span aria-hidden className="hidden h-9 w-[11.5rem] sm:block" />
            ) : user ? (
              <UserMenu user={user} />
            ) : (
              <>
                <div className="hidden lg:block">
                  <ButtonLink to={routes.signIn} variant="ghost" size="sm">
                    Sign In
                  </ButtonLink>
                </div>
                <div className="hidden sm:block">
                  <ButtonLink to={routes.getStarted} size="sm">
                    Get Started
                  </ButtonLink>
                </div>
              </>
            )}
            <button
              ref={menuButtonRef}
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-ink/5 lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X aria-hidden className="size-5" strokeWidth={1.85} />
              ) : (
                <Menu aria-hidden className="size-5" strokeWidth={1.85} />
              )}
            </button>
          </div>
        </div>

        <div
          id="mobile-menu"
          hidden={!menuOpen}
          className={cn(
            'absolute inset-x-0 top-full mt-2 rounded-2xl bg-surface p-2 shadow-float ring-1 ring-line lg:hidden',
          )}
        >
          <nav aria-label="Primary">
            <ul>
              {primaryNav.map((item) => (
                <li key={item.to}>
                  <NavItemLink
                    item={item}
                    className="flex h-12 items-center justify-between rounded-xl px-3 text-[0.9375rem] text-ink transition-colors duration-150 hover:bg-ink/5"
                    activeClassName="bg-ink/5"
                  />
                </li>
              ))}
            </ul>
          </nav>
          {user ? (
            <div className="mt-2 border-t border-line p-2 pt-4">
              <div className="flex items-center gap-3 px-1 pb-4">
                <Avatar name={user.profile.fullName} url={user.profile.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[0.9375rem] font-medium text-ink">{user.profile.fullName}</p>
                  <p className="truncate text-sm text-ink-muted">{user.email}</p>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <ButtonLink to={routes.dashboard}>
                  <LayoutDashboard aria-hidden />
                  Dashboard
                </ButtonLink>
                <Button variant="secondary" onClick={signOut}>
                  <LogOut aria-hidden />
                  Sign out
                </Button>
              </div>
            </div>
          ) : (
            status === 'anonymous' && (
              <div className="mt-2 grid gap-2 border-t border-line p-2 pt-4 sm:grid-cols-2">
                <ButtonLink to={routes.getStarted}>
                  Get Started
                  <ArrowRight aria-hidden />
                </ButtonLink>
                <ButtonLink to={routes.signIn} variant="secondary">
                  Sign In
                </ButtonLink>
              </div>
            )
          )}
        </div>
      </div>
    </header>
  )
}
