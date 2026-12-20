import { BookOpen, Check, Clock, Map as MapIcon, Sparkles } from 'lucide-react'
import { Container, IconTile, Section, SectionHeader } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'
import { learnFeatures } from '../data'

const stages = [
  { name: 'Foundations', topics: 'HTML, CSS, Git', state: 'done' },
  { name: 'JavaScript', topics: 'Logic, DOM, async', state: 'current' },
  { name: 'React', topics: 'Components, state', state: 'next' },
  { name: 'Portfolio', topics: 'Projects, deploy', state: 'next' },
] as const

/** Large bento card: a roadmap shown as connected stages. */
function RoadmapCard() {
  return (
    <article className="card flex flex-col p-6 md:p-8 lg:col-span-2">
      <div className="flex items-center gap-3">
        <IconTile icon={MapIcon} />
        <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-medium text-ink-muted">Personal roadmaps</span>
      </div>
      <h3 className="mt-6 max-w-[26rem] text-xl font-semibold tracking-[-0.02em] text-ink">
        A clear route from your first line of code to your first role
      </h3>
      <p className="mt-2 max-w-[34rem] text-[0.9375rem] leading-relaxed text-ink-muted">
        Stages, topics, resources, quizzes and projects in the right order, adjusted to your experience and the
        hours you have each week.
      </p>

      <ol aria-hidden className="mt-8 grid gap-3 sm:grid-cols-4">
        {stages.map((stage, i) => (
          <li
            key={stage.name}
            className={cn(
              'relative rounded-2xl p-4 ring-1',
              stage.state === 'current' ? 'bg-ink text-canvas ring-ink' : 'bg-sunken/70 ring-line',
            )}
          >
            <div className="flex items-center justify-between">
              <span className={cn('text-xs', stage.state === 'current' ? 'text-canvas/70' : 'text-ink-muted')}>
                Stage {i + 1}
              </span>
              {stage.state === 'done' && (
                <span className="flex size-5 items-center justify-center rounded-full bg-ink text-canvas">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
              {stage.state === 'current' && <span className="size-2 rounded-full bg-lavender" />}
            </div>
            <p className={cn('mt-3 text-sm font-semibold', stage.state === 'current' ? 'text-canvas' : 'text-ink')}>
              {stage.name}
            </p>
            <p className={cn('mt-0.5 text-xs', stage.state === 'current' ? 'text-canvas/70' : 'text-ink-muted')}>
              {stage.topics}
            </p>
          </li>
        ))}
      </ol>
    </article>
  )
}

/** Tall dark bento card for the AI learning assistant, with an illustrative exchange. */
function AssistantCard() {
  return (
    <article className="tone-inverse flex flex-col rounded-3xl bg-canvas p-6 text-ink shadow-float md:p-8 lg:row-span-2">
      <div className="flex items-center gap-3">
        <IconTile icon={Sparkles} tone="lavender" />
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-ink-muted">AI learning assistant</span>
      </div>
      <h3 className="mt-6 text-xl font-semibold tracking-[-0.02em]">Explanations whenever you are stuck</h3>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
        Ask about a concept, an error or your own code and get a clear, patient answer that points back to your
        lessons.
      </p>

      <div aria-hidden className="mt-8 space-y-3 lg:mt-auto">
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-white/10 px-4 py-3 text-[0.8125rem] leading-5">
          Why does my useEffect run twice?
        </p>
        <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-surface px-4 py-3 text-[0.8125rem] leading-5 text-ink-muted">
          In development, React’s Strict Mode runs effects twice to help you spot missing cleanup. It does not
          happen in production.
          <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-lavender-ink">
            <BookOpen className="size-3.5" />
            Related lesson: Effects and cleanup
          </span>
        </div>
        <p className="flex items-center gap-1.5 pt-1 text-xs text-ink-muted">
          <Clock className="size-3.5" />
          Example conversation
        </p>
      </div>
    </article>
  )
}

export function LearnFeatures() {
  return (
    <Section id="learn" aria-labelledby="learn-title" className="pt-0 md:pt-0">
      <Container>
        <SectionHeader
          id="learn-title"
          badge="Learn"
          badgeIcon={BookOpen}
          title="A structured way to build real skills"
          description="Not another pile of links. Everything you learn is organised, sequenced and connected to where you want to go."
        />

        <div className="mt-14 grid gap-4 lg:grid-cols-3 lg:gap-5">
          <RoadmapCard />
          <AssistantCard />
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:gap-5">
            {learnFeatures.map((feature, i) => (
              <article key={feature.title} className="card flex gap-4 p-6">
                <IconTile icon={feature.icon} tone={i % 2 === 0 ? 'lavender' : 'accent'} />
                <div>
                  <h3 className="text-base font-semibold tracking-[-0.01em] text-ink">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-pretty text-ink-muted">{feature.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  )
}
