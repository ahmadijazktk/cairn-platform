import { Workflow } from 'lucide-react'
import { Container, Section, SectionHeader } from '@/components/ui/Layout'
import { journeySteps } from '../data'

export function HowItWorks() {
  return (
    <Section id="how-it-works" aria-labelledby="how-title">
      <Container>
        <SectionHeader
          id="how-title"
          badge="How it works"
          badgeIcon={Workflow}
          title="Three steps. One clear path."
          description="Like the stone markers that guide travellers, CAIRN shows you the next step, then the one after that."
        />

        <ol className="relative mt-16 grid gap-5 md:grid-cols-3">
          {/* Dashed trail connecting the steps on wider screens. */}
          <span
            aria-hidden
            className="absolute top-12 right-[16.66%] left-[16.66%] hidden border-t-2 border-dashed border-line-strong md:block"
          />
          {journeySteps.map((step, i) => (
            <li key={step.title} className="relative flex flex-col items-center px-4 text-center">
              <div className="relative">
                <span className="flex size-24 items-center justify-center rounded-full bg-canvas">
                  <span className="flex size-20 items-center justify-center rounded-full bg-surface shadow-soft ring-1 ring-line">
                    <step.icon aria-hidden className="size-7 text-ink" strokeWidth={1.6} />
                  </span>
                </span>
                <span className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-ink text-xs font-semibold text-canvas ring-4 ring-canvas">
                  {i + 1}
                </span>
              </div>
              <h3 className="mt-6 text-h3 font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 max-w-[19rem] text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  )
}
