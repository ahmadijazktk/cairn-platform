import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { stageLevelLabels } from '@/features/careers/taxonomy'
import type { RoadmapProgress, RoadmapStage } from '@/features/careers/types'
import { StageProjects } from '@/features/projects/RoadmapProjects'
import type { RoadmapProjects } from '@/features/projects/types'
import { StageQuizzes } from '@/features/quizzes/RoadmapQuizzes'
import type { RoadmapQuizzes } from '@/features/quizzes/types'
import { cn } from '@/lib/cn'
import { formatHours } from './roadmapView'

interface StageSectionProps {
  stage: RoadmapStage
  index: number
  last: boolean
  progress: RoadmapProgress['stages'][number]
  current: boolean
  open: boolean
  hiddenCount: number
  onToggle: () => void
  quizzes: RoadmapQuizzes | null
  projects: RoadmapProjects | null
  children: ReactNode
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="text-label font-medium text-ink-muted uppercase">{title}</h4>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[0.9375rem] leading-snug text-ink">
            <span aria-hidden className="mt-[0.5rem] size-1.5 shrink-0 rounded-full bg-lavender" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One stage of the roadmap on a vertical trail: a summary row that opens into objectives and topics. */
export function StageSection({ stage, index, last, progress, current, open, hiddenCount, onToggle, quizzes, projects, children }: StageSectionProps) {
  const completed = progress.status === 'completed'
  const bodyId = `stage-${stage.key}-body`
  const percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0
  const totalHours = stage.topics.filter((topic) => !topic.optional).reduce((sum, topic) => sum + topic.hours, 0)

  return (
    <li id={`stage-${stage.key}`} className="relative grid scroll-mt-24 grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:gap-x-5">
      {!last && (
        <span
          aria-hidden
          className={cn(
            'absolute top-11 bottom-0 left-[1.125rem] w-px -translate-x-1/2 sm:left-[1.375rem]',
            completed ? 'bg-ink' : 'bg-line-strong',
          )}
        />
      )}
      <span
        aria-hidden
        className={cn(
          'relative mt-4 flex size-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums sm:size-11',
          completed && 'bg-ink text-canvas',
          current && !completed && 'bg-surface text-ink ring-2 ring-lavender',
          !current && !completed && 'bg-surface text-ink-muted ring-1 ring-line-strong',
        )}
      >
        {completed ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
      </span>

      <section aria-labelledby={`stage-${stage.key}-title`} className="min-w-0 pb-6">
        <h3 id={`stage-${stage.key}-title`}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
            className={cn(
              'group flex w-full items-start gap-4 rounded-2xl p-4 text-left transition-colors sm:p-5',
              open ? 'bg-surface shadow-soft ring-1 ring-line' : 'hover:bg-ink/[0.03]',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-ink-muted">
                <span className="font-medium">Stage {index + 1}</span>
                <span aria-hidden>·</span>
                <span>{stageLevelLabels[stage.level]}</span>
                {current && !completed && (
                  <span className="rounded-full bg-lavender/20 px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-lavender-ink uppercase">
                    You are here
                  </span>
                )}
                {completed && <span className="font-medium text-success">Completed</span>}
              </span>
              <span className="mt-1 block text-[1.125rem] leading-snug font-semibold tracking-[-0.015em] text-ink sm:text-[1.25rem]">
                {stage.title}
              </span>
              <span className="mt-2.5 flex items-center gap-3">
                <span
                  role="progressbar"
                  aria-label={`${stage.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={progress.total}
                  aria-valuenow={progress.completed}
                  className="h-1.5 w-full max-w-[12rem] overflow-hidden rounded-full bg-sunken"
                >
                  <span className="block h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${percent}%` }} />
                </span>
                <span className="shrink-0 text-[0.8125rem] text-ink-muted tabular-nums">
                  {progress.completed} of {progress.total} topics
                  <span className="hidden sm:inline"> · about {formatHours(totalHours)}</span>
                </span>
              </span>
            </span>
            <ChevronDown
              aria-hidden
              className={cn('mt-1 size-5 shrink-0 text-ink-muted transition-transform duration-200 group-hover:text-ink', open && 'rotate-180')}
            />
          </button>
        </h3>

        {open && (
          <div id={bodyId} className="px-1 pt-5 sm:px-5">
            <p className="max-w-[44rem] text-[0.9375rem] leading-relaxed text-ink-muted">{stage.description}</p>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <ListBlock title="Learning objectives" items={stage.objectives} />
              <div className="space-y-5">
                <div>
                  <h4 className="text-label font-medium text-ink-muted uppercase">Skills you’ll develop</h4>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink">{stage.skills.join(' · ')}</p>
                </div>
                <div>
                  <h4 className="text-label font-medium text-ink-muted uppercase">Technologies</h4>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {stage.technologies.map((tech) => (
                      <li key={tech} className="rounded-md bg-sunken px-2 py-1 text-[0.8125rem] font-medium text-ink">
                        {tech}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-ink">Topics</h4>
                {hiddenCount > 0 && (
                  <p className="text-[0.8125rem] text-ink-muted">
                    {hiddenCount} completed {hiddenCount === 1 ? 'topic' : 'topics'} hidden
                  </p>
                )}
              </div>
              <ol className="mt-1">{children}</ol>
            </div>

            <div className="mt-8 grid gap-6 border-t border-line pt-6 md:grid-cols-2">
              <ListBlock title="Practical exercises" items={stage.exercises} />
              <ListBlock title="Expected outcomes" items={stage.outcomes} />
            </div>

            <div className="mt-6 rounded-xl bg-sunken/70 px-4 py-3.5 text-sm leading-relaxed">
              <p className="font-medium text-ink">To complete this stage</p>
              <p className="mt-1 text-ink-muted">
                Mark all {progress.total} required topics as complete. Checkpoint: {stage.checkpoint}
              </p>
            </div>
            <StageQuizzes stageKey={stage.key} data={quizzes} />
            <StageProjects stageKey={stage.key} data={projects} />
          </div>
        )}
      </section>
    </li>
  )
}
