import { ArrowRight, Compass, GraduationCap, Languages, Route } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { DashboardPreview } from '../preview/DashboardPreview'

const highlights = [
  { label: 'For every experience level', icon: GraduationCap },
  { label: '13 technology career paths', icon: Route },
  { label: 'Resources in English, Urdu and Hindi', icon: Languages },
]

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative pt-14 pb-16 md:pt-20 md:pb-24">
      {/* Soft light behind the headline; decorative. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(60%_60%_at_50%_0%,color-mix(in_oklab,var(--lavender)_16%,transparent),transparent_70%)]"
      />

      <Container className="relative flex flex-col items-center text-center">
        <span className="animate-fade-up inline-flex items-center gap-2 rounded-full bg-surface py-1 pr-3.5 pl-1 text-[0.8125rem] text-ink-muted shadow-soft ring-1 ring-line">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-2.5 py-0.5 font-medium text-accent-ink">
            <span className="size-1.5 rounded-full bg-accent" />
            New
          </span>
          <span className="sm:hidden">Discover, learn and connect</span>
          <span className="hidden sm:inline">Career discovery, learning and community in one place</span>
        </span>

        <h1
          id="hero-title"
          className="animate-fade-up mt-7 max-w-[15ch] text-display font-semibold text-balance text-ink [animation-delay:80ms]"
        >
          Find your way forward in tech
        </h1>
        <p className="animate-fade-up mt-6 max-w-[36rem] text-lede text-pretty text-ink-muted [animation-delay:160ms]">
          Discover the career that suits you, learn it with a personal roadmap and hand-picked resources,
          and grow alongside developers on the same path.
        </p>

        <div className="animate-fade-up mt-9 flex w-full flex-col justify-center gap-3 [animation-delay:240ms] sm:w-auto sm:flex-row">
          <ButtonLink to={routes.assessment} size="lg">
            <Compass aria-hidden />
            Find your path
          </ButtonLink>
          <ButtonLink to={routes.paths} size="lg" variant="secondary">
            Explore career paths
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>

        <ul className="animate-fade-up mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3 [animation-delay:320ms]">
          {highlights.map(({ label, icon: Icon }) => (
            <li key={label} className="flex items-center gap-2 text-sm text-ink-muted">
              <Icon aria-hidden className="size-4 text-accent-ink" strokeWidth={1.85} />
              {label}
            </li>
          ))}
        </ul>
      </Container>

      <Container className="animate-fade-up relative mt-14 [animation-delay:420ms] md:mt-20">
        <DashboardPreview />
      </Container>
    </section>
  )
}
