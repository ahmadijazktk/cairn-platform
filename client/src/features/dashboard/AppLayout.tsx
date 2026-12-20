import { ArrowUpRight, Bell, LogOut, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Avatar } from '@/components/ui/Avatar'
import { routes } from '@/config/site'
import { useAuth, useCurrentUser } from '@/features/auth/authContext'
import { UnreadProvider } from '@/features/notifications/UnreadProvider'
import { useUnread } from '@/features/notifications/unreadContext'
import { browserTimeZone, progressApi } from '@/features/progress/progressApi'
import { useSignOut } from '@/features/auth/useSignOut'
import { PlatformNotices } from '@/features/platform/PlatformNotices'
import { cn } from '@/lib/cn'
import { type AppNavItem, visibleNav } from './appNav'

const DESKTOP_QUERY = '(min-width: 62rem)'

function UnreadBadge({ inverse }: { inverse?: boolean }) {
  const { unread } = useUnread()
  if (!unread) return null
  return (
    <span className={cn('min-w-5 rounded-full px-1.5 py-0.5 text-center text-[0.6875rem] font-semibold tabular-nums', inverse ? 'bg-canvas text-ink' : 'bg-lavender text-[#142641]')}>
      {unread > 99 ? '99+' : unread}
      <span className="sr-only"> unread</span>
    </span>
  )
}

function NavItem({ item }: { item: AppNavItem }) {
  const Icon = item.icon
  const base =
    'group flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-150 [&>svg]:size-[1.125rem] [&>svg]:shrink-0'

  if (item.publicPage) {
    return (
      <Link to={item.to} className={cn(base, 'text-ink-muted hover:bg-ink/5 hover:text-ink')}>
        <Icon aria-hidden strokeWidth={1.85} />
        <span className="flex-1">{item.label}</span>
        <ArrowUpRight aria-hidden className="size-3.5! opacity-0 transition-opacity group-hover:opacity-60" />
      </Link>
    )
  }

  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(base, isActive ? 'bg-ink font-medium text-canvas shadow-button' : 'text-ink-muted hover:bg-ink/5 hover:text-ink')
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden strokeWidth={1.85} />
          <span className="flex-1">{item.label}</span>
          {item.unreadBadge && <UnreadBadge inverse={isActive} />}
          {item.soon && (
            <span
              className={cn(
                'rounded-md px-1.5 py-0.5 text-[0.6875rem] font-medium',
                isActive ? 'bg-canvas/15 text-canvas' : 'bg-sunken text-ink-muted',
              )}
            >
              Soon
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

/** The sidebar contents, shared by the fixed desktop column and the mobile drawer. */
function SidebarContent() {
  const user = useCurrentUser()
  const signOut = useSignOut()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Logo to={routes.dashboard} label="CAIRN dashboard" />
      </div>

      <nav aria-label="App" className="flex-1 overflow-y-auto px-3 pb-6">
        {visibleNav(user).map((group) => (
          <div key={group.title} className="mt-5 first:mt-2">
            <p className="px-3 pb-2 text-label font-medium tracking-wide text-ink-muted/80 uppercase">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl p-2">
          <Avatar name={user.profile.fullName} url={user.profile.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{user.profile.fullName}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
          <ThemeToggle />
        </div>
        <div className="mt-1 flex gap-1">
          <Link
            to={routes.home}
            className="flex h-9 flex-1 items-center gap-2 rounded-xl px-3 text-[0.8125rem] text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.85} />
            Website
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="flex h-9 items-center gap-2 rounded-xl px-3 text-[0.8125rem] text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <LogOut aria-hidden className="size-4" strokeWidth={1.85} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}

function MobileBell() {
  const { unread } = useUnread()
  return (
    <Link
      to={routes.notifications}
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      className="relative flex size-10 items-center justify-center rounded-xl text-ink transition-colors hover:bg-ink/5"
    >
      <Bell aria-hidden className="size-5" strokeWidth={1.85} />
      {unread > 0 && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-lavender ring-2 ring-surface" />}
    </Link>
  )
}

/** Saves the browser's time zone once, so days, streaks and reminders follow the learner's own clock. */
function useTimezoneOnce() {
  const user = useCurrentUser()
  const { setUser } = useAuth()
  const missing = user.timezone === null
  useEffect(() => {
    if (!missing) return
    const zone = browserTimeZone()
    if (!zone) return
    progressApi.setTimezone(zone).then(
      () => setUser({ ...user, timezone: zone }),
      () => undefined, // tried again on the next visit; days count in UTC until then
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing])
}

/**
 * The signed-in application: a fixed sidebar on desktop, and a top bar with a
 * slide-in drawer (a modal <dialog>, so focus is trapped) below 992px.
 */
export function AppLayout() {
  return (
    <UnreadProvider>
      <AppFrame />
    </UnreadProvider>
  )
}

function AppFrame() {
  const user = useCurrentUser()
  useTimezoneOnce()
  const location = useLocation()
  const drawerRef = useRef<HTMLDialogElement>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Close the drawer on navigation, and when the screen grows to desktop width.
  const [lastKey, setLastKey] = useState(location.key)
  if (lastKey !== location.key) {
    setLastKey(location.key)
    setDrawerOpen(false)
  }

  useEffect(() => {
    const drawer = drawerRef.current
    if (!drawer) return
    if (drawerOpen && !drawer.open) drawer.showModal()
    if (!drawerOpen && drawer.open) drawer.close()
  }, [drawerOpen])

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const onChange = (event: MediaQueryListEvent) => event.matches && setDrawerOpen(false)
    desktop.addEventListener('change', onChange)
    return () => desktop.removeEventListener('change', onChange)
  }, [])

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#app-main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation"
          aria-expanded={drawerOpen}
          className="flex size-10 items-center justify-center rounded-xl text-ink transition-colors hover:bg-ink/5"
        >
          <Menu aria-hidden className="size-5" strokeWidth={1.85} />
        </button>
        <Logo to={routes.dashboard} label="CAIRN dashboard" />
        <div className="flex items-center gap-1">
          <MobileBell />
          <Link to={routes.profile} aria-label="Your profile" className="rounded-full">
            <Avatar name={user.profile.fullName} url={user.profile.avatarUrl} size="sm" />
          </Link>
        </div>
      </header>

      <dialog
        ref={drawerRef}
        aria-label="Navigation"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => event.target === event.currentTarget && setDrawerOpen(false)}
        className="m-0 h-dvh max-h-none w-[min(18rem,85vw)] max-w-none bg-surface p-0 shadow-float backdrop:bg-[#142641]/45 lg:hidden"
      >
        {drawerOpen && (
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3 right-3 z-10 flex size-10 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X aria-hidden className="size-5" strokeWidth={1.85} />
            </button>
            <SidebarContent />
          </div>
        )}
      </dialog>

      <main id="app-main" tabIndex={-1} className="min-w-0 focus:outline-none lg:pl-64">
        <PlatformNotices className="px-4 pt-4 sm:px-6 lg:px-10" />
        <Outlet />
      </main>
    </div>
  )
}
