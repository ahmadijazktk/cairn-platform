import { ArrowUp, Check, Layers, Send } from 'lucide-react'
import { Container, IconTile, Section, SectionHeader } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'
import { pillars } from '../data'

/** Mini illustrations inside each pillar card. Decorative. */
function DiscoverVisual() {
  const rows = [
    { label: 'Frontend', width: '88%', strong: true },
    { label: 'UI/UX Design', width: '70%' },
    { label: 'Full-Stack', width: '58%' },
  ]
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex justify-between text-xs">
            <span className={cn(row.strong ? 'font-medium text-ink' : 'text-ink-muted')}>{row.label}</span>
            {row.strong && <span className="font-medium text-accent-ink">Best match</span>}
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-surface ring-1 ring-line">
            <div
              className={cn('h-full rounded-full', row.strong ? 'bg-ink' : 'bg-accent/45')}
              style={{ width: row.width }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function LearnVisual() {
  const steps = [
    { label: 'HTML and CSS', state: 'done' },
    { label: 'JavaScript', state: 'current' },
    { label: 'React', state: 'next' },
  ] as const
  return (
    <ol className="relative space-y-3">
      <span aria-hidden className="absolute top-3 bottom-3 left-[0.6875rem] w-px bg-line-strong" />
      {steps.map((step) => (
        <li key={step.label} className="relative flex items-center gap-3 text-xs">
          <span
            className={cn(
              'flex size-[1.375rem] items-center justify-center rounded-full',
              step.state === 'done' && 'bg-ink text-canvas',
              step.state === 'current' && 'bg-surface ring-2 ring-accent',
              step.state === 'next' && 'bg-surface ring-1 ring-line-strong',
            )}
          >
            {step.state === 'done' && <Check className="size-3" strokeWidth={3} />}
            {step.state === 'current' && <span className="size-2 rounded-full bg-accent" />}
          </span>
          <span className={cn(step.state === 'next' ? 'text-ink-muted' : 'font-medium text-ink')}>{step.label}</span>
          {step.state === 'current' && (
            <span className="ml-auto rounded-md bg-accent/12 px-2 py-0.5 text-[0.6875rem] font-medium text-accent-ink">
              In progress
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}

function ConnectVisual() {
  return (
    <div>
      <div className="flex items-center gap-2 rounded-xl bg-surface p-1.5 pl-3 ring-1 ring-line">
        <span className="flex-1 truncate text-xs text-ink-muted">Ask the Frontend community…</span>
        <span className="flex size-7 items-center justify-center rounded-lg bg-ink text-canvas">
          <Send className="size-3.5" strokeWidth={2} />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {['#react', '#career-switch', '#first-job'].map((tag) => (
          <span key={tag} className="rounded-md bg-surface px-2 py-1 text-[0.6875rem] text-ink-muted ring-1 ring-line">
            {tag}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded-md bg-lavender/18 px-2 py-1 text-[0.6875rem] font-medium text-lavender-ink">
          <ArrowUp className="size-3" strokeWidth={2.5} />
          Helpful
        </span>
      </div>
    </div>
  )
}

const visuals = [DiscoverVisual, LearnVisual, ConnectVisual]
const tones = ['accent', 'lavender', 'ink'] as const

export function Pillars() {
  return (
    <Section id="platform" aria-labelledby="platform-title">
      <Container>
        <SectionHeader
          id="platform-title"
          badge="One platform"
          badgeIcon={Layers}
          title="Everything you need to move forward"
          description="CAIRN brings three experiences together, so you always know where you are heading, what to learn next and who is on the path with you."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-3 md:gap-5">
          {pillars.map((pillar, i) => {
            const Visual = visuals[i]
            return (
              <article key={pillar.name} className="card flex flex-col p-6 md:p-7">
                <div className="flex items-center justify-between">
                  <IconTile icon={pillar.icon} tone={tones[i]} />
                  <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-medium text-ink-muted">
                    0{i + 1} · {pillar.name}
                  </span>
                </div>
                <h3 className="mt-6 text-h3 font-semibold text-ink">{pillar.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{pillar.description}</p>
                <div aria-hidden className="mt-7 rounded-2xl bg-sunken/70 p-4 md:mt-auto md:translate-y-0">
                  <Visual />
                </div>
              </article>
            )
          })}
        </div>
      </Container>
    </Section>
  )
}
