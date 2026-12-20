import { ArrowRight, Compass, RotateCcw, Sparkles } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { Container, IconTile, Section, SectionHeader } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { cn } from '@/lib/cn'
import { assessmentDimensions, sampleQuestion } from '../data'

/** Static, clearly labelled preview of the assessment. Not interactive by design. */
function AssessmentPreview() {
  return (
    <figure className="relative">
      <div aria-hidden className="card p-6 pb-24 md:p-8 md:pb-24">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-medium whitespace-nowrap text-ink-muted">
            <Compass className="size-3.5" strokeWidth={2} />
            Question 3 of 12
          </span>
          <div className="flex gap-1">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className={cn('h-1.5 w-5 rounded-full', i < 2 ? 'bg-ink' : 'bg-sunken')} />
            ))}
          </div>
        </div>
        <p className="mt-6 text-xl font-semibold tracking-[-0.02em] text-ink">{sampleQuestion.prompt}</p>
        <ul className="mt-5 space-y-2.5">
          {sampleQuestion.options.map((option, i) => {
            const selected = i === sampleQuestion.selectedIndex
            return (
              <li
                key={option}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-4 py-3 text-sm ring-1',
                  selected ? 'bg-accent/8 text-ink ring-accent' : 'text-ink-muted ring-line',
                )}
              >
                <span
                  className={cn(
                    'flex size-[1.125rem] shrink-0 items-center justify-center rounded-full ring-1',
                    selected ? 'ring-accent' : 'ring-line-strong',
                  )}
                >
                  {selected && <span className="size-2.5 rounded-full bg-accent" />}
                </span>
                {option}
              </li>
            )
          })}
        </ul>
      </div>

      <div
        aria-hidden
        className="relative mx-4 -mt-16 rounded-3xl bg-ink p-5 text-canvas shadow-float sm:mr-6 sm:ml-auto sm:w-[23rem]"
      >
        <div className="flex items-center gap-2 text-xs text-canvas/70">
          <Sparkles className="size-3.5 text-lavender" strokeWidth={2} />
          Example result
        </div>
        <p className="mt-3 text-xs text-canvas/70">Your best match</p>
        <p className="text-lg font-semibold tracking-[-0.02em]">Frontend Development</p>
        <p className="mt-1.5 text-[0.8125rem] leading-5 text-canvas/75">
          You enjoy visual problem solving and seeing your work come to life straight away.
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {['UI/UX Design', 'Full-Stack'].map((p) => (
            <span key={p} className="rounded-md bg-white/10 px-2 py-1 text-[0.6875rem]">
              Also consider: {p}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">
        A preview of the career discovery assessment: a sample question and an example result.
      </figcaption>
    </figure>
  )
}

export function Discover() {
  return (
    <Section id="discover" aria-labelledby="discover-title">
      <Container className="grid items-center gap-14 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHeader
            id="discover-title"
            align="start"
            badge="Career discovery"
            badgeIcon={Compass}
            title="Not sure where you fit? Start with what you enjoy."
            description="Our guided assessment looks at four things about you, then suggests the careers that suit you best and explains the reasoning behind each one."
          />

          <dl className="mt-10 grid gap-3 sm:grid-cols-2">
            {assessmentDimensions.map((item) => (
              <div key={item.term} className="flex gap-3.5 rounded-2xl bg-surface p-4 ring-1 ring-line">
                <IconTile icon={item.icon} size="sm" tone="lavender" />
                <div>
                  <dt className="text-sm font-semibold text-ink">{item.term}</dt>
                  <dd className="mt-0.5 text-[0.8125rem] leading-5 text-ink-muted">{item.detail}</dd>
                </div>
              </div>
            ))}
          </dl>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <ButtonLink to={routes.assessment}>
              Take the assessment
              <ArrowRight aria-hidden />
            </ButtonLink>
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <RotateCcw aria-hidden className="size-4" strokeWidth={1.85} />
              A starting point, not a verdict.
            </p>
          </div>
        </div>

        <AssessmentPreview />
      </Container>
    </Section>
  )
}
