import { ArrowRight, Compass, Mountain } from 'lucide-react'
import { CairnMark } from '@/components/brand/Logo'
import { ButtonLink } from '@/components/ui/Button'
import { Badge, Container, Section } from '@/components/ui/Layout'
import { routes } from '@/config/site'

interface FinalCtaProps {
  /** The secondary action. Defaults to the career path catalog. */
  secondary?: { to: string; label: string }
}

export function FinalCta({ secondary = { to: routes.paths, label: 'Explore career paths' } }: FinalCtaProps) {
  return (
    <Section aria-labelledby="cta-title" className="pt-0 md:pt-0">
      <Container>
        <div className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(180deg,var(--sky-top),var(--sky-mid)_60%,var(--canvas))] px-6 py-16 text-center ring-1 ring-line sm:px-10 md:py-24">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -bottom-24 left-1/2 h-64 w-[44rem] -translate-x-1/2 rounded-[50%] bg-white/50 blur-2xl dark:bg-white/[0.03]" />
            <CairnMark className="absolute -bottom-6 -left-10 h-48 opacity-[0.07] sm:h-64" />
            <CairnMark className="absolute -top-8 -right-12 h-40 rotate-6 opacity-[0.05] sm:h-56" />
          </div>

          <div className="relative flex flex-col items-center">
            <Badge icon={Mountain}>Your journey starts here</Badge>
            <h2 id="cta-title" className="mt-6 max-w-[18ch] text-h2 font-semibold text-balance text-ink">
              Every path starts with a single step
            </h2>
            <p className="mt-4 max-w-[32rem] text-lede text-pretty text-ink-muted">
              Answer a few questions about what you enjoy. CAIRN will help you find a direction and the first
              step to take.
            </p>
            <div className="mt-9 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <ButtonLink to={routes.assessment} size="lg">
                <Compass aria-hidden />
                Find your path
              </ButtonLink>
              <ButtonLink to={secondary.to} size="lg" variant="secondary">
                {secondary.label}
                <ArrowRight aria-hidden />
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  )
}
