import { ArrowRight, PartyPopper } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { Roadmap, RoadmapProgress } from '@/features/careers/types'
import { formatHours, scheduleText } from './roadmapView'

interface RoadmapOverviewProps {
  roadmap: Roadmap
  progress: RoadmapProgress
  onResume: (topicKey: string) => void
}

/** Overall progress, calculated by the server from the topics the learner has completed. */
export function RoadmapOverview({ roadmap, progress, onResume }: RoadmapOverviewProps) {
  const { overall, resume } = progress
  const currentStage = roadmap.stages.find((stage) => stage.key === progress.currentStageKey)
  const schedule = scheduleText(progress)
  const finished = overall.total > 0 && overall.completed === overall.total

  const facts = [
    { term: 'Stages completed', detail: `${progress.stagesCompleted} of ${progress.totalStages}` },
    { term: 'Current stage', detail: currentStage?.title ?? (finished ? 'All stages complete' : '—') },
    {
      term: 'Study time',
      detail: `About ${formatHours(overall.requiredHours)}`,
      note: overall.completed > 0 ? `${formatHours(overall.remainingHours)} left` : 'Across all required topics',
    },
    {
      term: 'Your estimate',
      detail: schedule ? schedule.charAt(0).toUpperCase() + schedule.slice(1) : 'Set a weekly pace',
      note: schedule ? 'Study time only, not a promise about job readiness' : 'Choose a pace below to see one',
    },
  ]

  return (
    <section aria-labelledby="overview-title" className="card overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="border-b border-line p-6 lg:border-r lg:border-b-0 md:p-7">
          <h2 id="overview-title" className="text-label font-medium text-ink-muted uppercase">
            Roadmap progress
          </h2>
          <p className="mt-3 text-[2.5rem] leading-none font-semibold tracking-[-0.04em] text-ink tabular-nums">
            {overall.percent}%
          </p>
          <div
            role="progressbar"
            aria-label="Roadmap progress"
            aria-valuemin={0}
            aria-valuemax={overall.total}
            aria-valuenow={overall.completed}
            aria-valuetext={`${overall.completed} of ${overall.total} required topics complete`}
            className="mt-4 h-2 overflow-hidden rounded-full bg-sunken"
          >
            <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${overall.percent}%` }} />
          </div>
          <p className="mt-3 text-sm text-ink-muted">
            {overall.completed} of {overall.total} required topics
            {overall.optionalCompleted > 0 && ` · ${overall.optionalCompleted} optional`}
          </p>
        </div>

        <dl className="grid grid-cols-2">
          {facts.map((fact, i) => (
            <div
              key={fact.term}
              className={`p-5 md:p-6 ${i % 2 === 1 ? 'border-l border-line' : ''} ${i >= 2 ? 'border-t border-line' : ''}`}
            >
              <dt className="text-[0.8125rem] text-ink-muted">{fact.term}</dt>
              <dd className="mt-1 text-[0.9375rem] leading-snug font-semibold text-ink">{fact.detail}</dd>
              {fact.note && <dd className="mt-1 text-xs leading-snug text-ink-muted">{fact.note}</dd>}
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-3 border-t border-line bg-sunken/50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between md:px-7">
        {resume ? (
          <>
            <p className="min-w-0 text-sm text-ink-muted">
              {overall.completed === 0 ? 'Start with' : 'Pick up where you left off'}:{' '}
              <span className="font-medium text-ink">{resume.title}</span>
            </p>
            <Button size="sm" onClick={() => onResume(resume.topicKey)} className="self-start sm:self-auto">
              {overall.completed === 0 ? 'Start' : 'Resume'}
              <ArrowRight aria-hidden />
            </Button>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-ink">
            <PartyPopper aria-hidden className="size-4 text-lavender-ink" strokeWidth={2} />
            You’ve completed every required topic on this roadmap.
          </p>
        )}
      </div>
    </section>
  )
}
