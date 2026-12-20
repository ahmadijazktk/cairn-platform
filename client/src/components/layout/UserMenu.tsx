import { ChevronDown, LayoutDashboard, LogOut, PenLine, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { routes } from '@/config/site'
import type { User } from '@/features/auth/types'
import { useSignOut } from '@/features/auth/useSignOut'
import { cn } from '@/lib/cn'

const itemClass =
  'flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm text-ink transition-colors hover:bg-ink/5 [&_svg]:size-4 [&_svg]:text-ink-muted'

/** The signed-in user's avatar button and a small disclosure menu. */
export function UserMenu({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const signOut = useSignOut()

  const [lastKey, setLastKey] = useState(location.key)
  if (lastKey !== location.key) {
    setLastKey(location.key)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const firstName = user.profile.fullName.split(' ')[0]

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="user-menu"
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 items-center gap-2 rounded-full py-0.5 pr-2.5 pl-0.5 text-sm font-medium text-ink transition-colors hover:bg-ink/5"
      >
        <Avatar name={user.profile.fullName} url={user.profile.avatarUrl} size="sm" />
        <span className="hidden max-w-[9rem] truncate sm:inline">{firstName}</span>
        <span className="sr-only">Account menu</span>
        <ChevronDown aria-hidden className={cn('size-4 text-ink-muted transition-transform', open && 'rotate-180')} />
      </button>

      <div
        id="user-menu"
        hidden={!open}
        className="absolute top-full right-0 mt-3 w-64 rounded-2xl bg-surface p-2 shadow-float ring-1 ring-line"
      >
        <div className="border-b border-line px-3 pt-2 pb-3">
          <p className="truncate text-sm font-medium text-ink">{user.profile.fullName}</p>
          <p className="truncate text-[0.8125rem] text-ink-muted">{user.email}</p>
        </div>
        <ul className="pt-2">
          <li>
            <Link to={routes.dashboard} className={itemClass}>
              <LayoutDashboard aria-hidden />
              Dashboard
            </Link>
          </li>
          <li>
            <Link to={routes.profile} className={itemClass}>
              <UserRound aria-hidden />
              Your profile
            </Link>
          </li>
          <li>
            <Link to={routes.editProfile} className={itemClass}>
              <PenLine aria-hidden />
              Edit profile
            </Link>
          </li>
          <li className="mt-1 border-t border-line pt-1">
            <button type="button" onClick={signOut} className={itemClass}>
              <LogOut aria-hidden />
              Sign out
            </button>
          </li>
        </ul>
      </div>
    </div>
  )
}
