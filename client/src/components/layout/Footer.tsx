import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { Container } from '@/components/ui/Layout'
import { footerNav } from '@/config/site'

const YEAR = new Date().getFullYear()

export function Footer() {
  return (
    <footer className="pt-4 pb-2">
      <Container>
        <div className="card grid gap-y-12 p-8 md:p-10 lg:grid-cols-12 lg:gap-x-8">
          <div className="lg:col-span-5">
            <Logo />
            <p className="mt-5 max-w-[24rem] text-sm leading-6 text-pretty text-ink-muted">
              CAIRN helps people discover a career in technology, learn it step by step and keep going
              together.
            </p>
            <p className="mt-6 inline-flex items-center rounded-full bg-sunken px-3 py-1.5 text-[0.8125rem] font-medium text-ink">
              Find your way forward.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
            {footerNav.map((group) => (
              <div key={group.title}>
                <h2 className="text-sm font-semibold text-ink">{group.title}</h2>
                <ul className="mt-4 space-y-3">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        className="rounded-sm text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-2 px-2 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {YEAR} CAIRN. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            Built with
            <Heart aria-hidden className="size-3.5 fill-lavender text-lavender" />
            for learners everywhere.
          </p>
        </div>
      </Container>
    </footer>
  )
}
