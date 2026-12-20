import { LogOut, Moon, Sun } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { useLocation } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useCurrentUser } from '@/features/auth/authContext'
import { useSignOut } from '@/features/auth/useSignOut'
import { PageShell } from '@/features/dashboard/PageShell'
import { NotificationPreferences } from '@/features/notifications/NotificationPreferences'
import { ChangePasswordForm } from '@/features/profile/ChangePasswordForm'
import { cn } from '@/lib/cn'
import { DeleteAccount, PrivacySummary } from './AccountPrivacy'
import { useTheme } from '@/lib/theme'
import { usePageTitle } from '@/lib/usePageTitle'

function Row({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-24 gap-5 p-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10 md:p-8">
      <div>
        <h2 id={`${id}-title`} className="font-semibold text-ink">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

const memberSince = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))

export function SettingsPage() {
  usePageTitle('Settings')
  const user = useCurrentUser()
  const signOut = useSignOut()
  const { theme, toggleTheme } = useTheme()
  const { hash } = useLocation()

  // Links such as /settings#notifications open on that section.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <PageShell>
      <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Settings</h1>
      <p className="mt-2 text-[0.9375rem] text-ink-muted">Your account, notifications, reminders, sign-in and how CAIRN looks on this device.</p>

      <div className="card mt-8 divide-y divide-line">
        <Row id="account" title="Account" description="The email you sign in with can’t be changed yet.">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">Email</dt>
              <dd className="mt-1 font-medium break-all text-ink">{user.email}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Member since</dt>
              <dd className="mt-1 font-medium text-ink">{memberSince(user.createdAt)}</dd>
            </div>
          </dl>
        </Row>

        <Row id="notifications" title="Notifications and reminders" description="Choose what CAIRN tells you about, and when you plan to learn.">
          <NotificationPreferences />
        </Row>

        <Row id="appearance" title="Appearance" description="Saved in this browser only.">
          <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full bg-sunken p-1">
            {(['light', 'dark'] as const).map((option) => {
              const selected = theme === option
              const Icon = option === 'light' ? Sun : Moon
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => !selected && toggleTheme()}
                  className={cn(
                    'inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium capitalize transition-colors',
                    selected ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <Icon aria-hidden className="size-4" strokeWidth={1.85} />
                  {option}
                </button>
              )
            })}
          </div>
        </Row>

        <Row id="password" title="Password" description="Changing it keeps you signed in here and signs out every other device.">
          <ChangePasswordForm />
        </Row>

        <Row id="session" title="Sign out" description="Ends your session on this device.">
          <Button variant="secondary" onClick={signOut}>
            <LogOut aria-hidden />
            Sign out
          </Button>
        </Row>

        <Row id="privacy" title="Privacy" description="Who can see what you do on CAIRN.">
          <PrivacySummary />
        </Row>

        <Row id="delete-account" title="Delete account" description="Removes your account and your data from CAIRN.">
          <DeleteAccount />
        </Row>
      </div>
    </PageShell>
  )
}
