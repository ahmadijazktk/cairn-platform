import { Compass, KeyRound, type LucideIcon, ShieldCheck, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { CairnAppIcon } from '@/components/brand/Logo'
import { Container } from '@/components/ui/Layout'
import { usePageTitle } from '@/lib/usePageTitle'

type AsideVariant = 'welcome' | 'join' | 'recover'

const asides: Record<AsideVariant, { eyebrow: string; title: string; points: Array<{ icon: LucideIcon; text: string }> }> = {
  join: {
    eyebrow: 'Your CAIRN account',
    title: 'Every journey starts with one marker.',
    points: [
      { icon: Compass, text: 'Keep the career path you’re exploring in one place.' },
      { icon: UserRound, text: 'Build a profile of your skills, goals and links.' },
      { icon: ShieldCheck, text: 'Your password is hashed and never stored as you typed it.' },
    ],
  },
  welcome: {
    eyebrow: 'Welcome back',
    title: 'Pick up the trail where you left it.',
    points: [
      { icon: UserRound, text: 'Your profile, path and goals are waiting for you.' },
      { icon: ShieldCheck, text: 'You stay signed in on this device until you sign out.' },
    ],
  },
  recover: {
    eyebrow: 'Account recovery',
    title: 'Lost the trail? We’ll help you back.',
    points: [
      { icon: KeyRound, text: 'Reset links work once and expire after 30 minutes.' },
      { icon: ShieldCheck, text: 'Changing your password signs out every other device.' },
    ],
  },
}

/** A small cairn of stacked stones with the trail leading to it. */
function CairnStack() {
  return (
    <svg viewBox="0 0 260 190" aria-hidden className="w-full max-w-[21rem]">
      <path
        d="M0 128 C 30 150, 58 172, 86 176 M214 174 C 232 168, 246 158, 260 146"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <ellipse cx="150" cy="176" rx="72" ry="10" className="fill-ink/8" />
      <path d="M92 156c2-18 28-26 58-26s58 7 59 24c1 13-26 20-59 20s-60-5-58-18z" className="fill-ink/22" />
      <path d="M108 124c1-13 19-19 41-19s42 6 42 18c0 10-19 15-42 15s-42-4-41-14z" className="fill-ink/34" />
      <path d="M122 96c1-9 13-13 28-13s28 4 28 12c0 7-13 11-28 11s-29-3-28-10z" className="fill-ink/50" />
      <path d="M134 72c1-7 8-10 17-10s17 3 17 9c0 6-8 9-17 9s-18-2-17-8z" className="fill-lavender" />
    </svg>
  )
}

interface AuthLayoutProps {
  title: string
  description: ReactNode
  aside: AsideVariant
  children: ReactNode
  /** Links under the form, e.g. "New to CAIRN? Create an account". */
  footer?: ReactNode
  pageTitle?: string
}

/**
 * The frame for sign-in, sign-up and password recovery: the form on the left,
 * a navy panel on the right (desktop only) that says what the account is for.
 */
export function AuthLayout({ title, description, aside, children, footer, pageTitle }: AuthLayoutProps) {
  usePageTitle(pageTitle ?? title)
  const content = asides[aside]

  return (
    <Container className="py-8 md:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-14">
        <div className="flex flex-col justify-center py-4 lg:py-10">
          <div className="mx-auto w-full max-w-[27rem]">
            <CairnAppIcon className="size-12 shadow-float" />
            <h1 className="mt-7 text-[2.125rem] leading-[1.1] font-semibold tracking-[-0.035em] text-balance text-ink">
              {title}
            </h1>
            <div className="mt-3 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{description}</div>
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-ink-muted">{footer}</div>}
          </div>
        </div>

        <aside
          aria-label={content.eyebrow}
          className="tone-inverse relative hidden overflow-hidden rounded-[2rem] bg-canvas p-10 text-ink lg:flex lg:flex-col xl:p-12"
        >
          <p className="text-label font-medium tracking-wide text-ink-muted uppercase">{content.eyebrow}</p>
          <p className="mt-4 max-w-[17ch] text-[2rem] leading-[1.12] font-semibold tracking-[-0.035em] text-balance">
            {content.title}
          </p>
          <div className="mt-auto flex justify-end pt-10 text-ink">
            <CairnStack />
          </div>
          <ul className="mt-8 space-y-4 border-t border-line pt-8">
            {content.points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-[0.9375rem] leading-snug text-ink-muted">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface text-lavender">
                  <Icon aria-hidden className="size-4" strokeWidth={1.85} />
                </span>
                <span className="pt-0.5">{text}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Container>
  )
}
