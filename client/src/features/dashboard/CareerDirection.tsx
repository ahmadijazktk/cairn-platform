import { ArrowRight, Check, Compass } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { DifficultyMeter } from '@/components/ui/Feedback'
import { IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { careerIcon, fieldTones, getField } from '@/features/careers/taxonomy'
import type { CareerSummary, RoadmapSummary, StageStatus } from '@/features/careers/types'
import { cn } from '@/lib/cn'

interface CareerDirectionProps {
  career: CareerSummary | null
  roadmap: RoadmapSummary | null
}

function StageMarker({ status, index }: { status: StageStatus; index: number }) {
  return (
    <span
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        status === 'completed' && 'bg-ink text-canvas',
        status === 'in-progress' && 'bg-lavender text-ink ring-2 ring-lavender/40',
        status === 'not-started' && 'ring-1 ring-line-strong text-ink-muted',
      )}
    >
      {status === 'completed' ? <Check aria-hidden className="size-3.5" /> : index + 1}
    </span>
  )
}

const statusLabel: Record<StageStatus, string> = {
  completed: 'completed',
  'in-progress': 'in progress',
  'not-started': 'not started',
}

/** The learner's primary path with their real roadmap progress, or a reason to choose one. */
export function CareerDirection({ career, roadmap }: CareerDirectionProps) {
  if (!career) {
    return (
      <section aria-labelledby="direction-title" className="rounded-3xl border border-dashed border-line-strong p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-4">
            <IconTile icon={Compass} tone="lavender" />
            <div>
              <h2 id="direction-title" className="text-h3 font-semibold text-ink">
                You haven’t chosen a direction yet
              </h2>
              <p className="mt-1.5 max-w-[34rem] text-[0.9375rem] leading-relaxed text-ink-muted">
                A direction turns “learn to code” into a short list of skills worth your time, with a roadmap you can
                tick off as you go. You can change it whenever you like.
              </p>
            </div>
          </div>
          <ButtonLink to={routes.paths} className="self-start md:self-center">
            Discover careers
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>
      </section>
    )
  }

  const technologies = career.technologies.flatMap((group) => group.items).slice(0, 8)
  const roadmapLink = routes.roadmapFor(career.slug)
  const resumeLink = roadmap?.resume ? `${roadmapLink}?topic=${encodeURIComponent(roadmap.resume.topicKey)}` : roadmapLink
  const started = (roadmap?.overall.completed ?? 0) > 0
  const finished = roadmap !== null && roadmap.overall.total > 0 && roadmap.overall.completed === roadmap.overall.total

  return (
    <section aria-labelledby="direction-title" className="tone-inverse overflow-hidden rounded-3xl bg-canvas text-ink">
      <div className="p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <IconTile icon={careerIcon(career.slug)} tone={fieldTones[career.field]} size="lg" />
            <div>
              <p className="text-label font-medium tracking-wide text-ink-muted uppercase">Your direction</p>
              <h2 id="direction-title" className="mt-1 text-[1.5rem] leading-tight font-semibold tracking-tight">
                {career.title}
              </h2>
            </div>
          </div>
          <Link to={routes.path(career.slug)} className="rounded-sm text-sm text-ink-muted hover:text-ink">
            Career guide
          </Link>
        </div>

        <p className="mt-5 max-w-[40rem] text-[0.9375rem] leading-relaxed text-ink-muted">{career.tagline}</p>

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 text-sm">
          <div>
            <dt className="text-ink-muted">Field</dt>
            <dd className="mt-1 font-medium">{getField(career.field).name}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Difficulty</dt>
            <dd className="mt-1 font-medium">
              <DifficultyMeter level={career.difficulty} />
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Typical preparation</dt>
            <dd className="mt-1 font-medium">{career.duration.label}</dd>
          </div>
        </dl>

        <ul aria-label="Key technologies" className="mt-6 flex flex-wrap gap-1.5">
          {technologies.map((tech) => (
            <li key={tech} className="rounded-md bg-surface px-2 py-1 text-xs font-medium text-ink">
              {tech}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-line bg-sunken/60 p-6 md:px-8">
        {roadmap ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">Your roadmap</h3>
              <p className="text-xs text-ink-muted tabular-nums">
                {roadmap.overall.completed} of {roadmap.overall.total} required topics · {roadmap.stagesCompleted} of{' '}
                {roadmap.totalStages} stages
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Roadmap progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={roadmap.overall.percent}
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
            >
              <div className="h-full rounded-full bg-ink" style={{ width: `${roadmap.overall.percent}%` }} />
            </div>

            <ol
              className="mt-5 grid gap-3 sm:grid-cols-(--stage-cols) sm:gap-2"
              style={{ '--stage-cols': `repeat(${roadmap.stages.length}, minmax(0, 1fr))` } as CSSProperties}
            >
              {roadmap.stages.map((stage, i) => (
                <li key={stage.key} className="flex items-start gap-3 sm:flex-col sm:gap-2">
                  <span className="flex items-center gap-2 sm:w-full">
                    <StageMarker status={stage.status} index={i} />
                    <span aria-hidden className="hidden h-px flex-1 bg-line-strong sm:block" />
                  </span>
                  <span className="text-[0.8125rem] leading-snug text-ink-muted">
                    <span className={cn(stage.key === roadmap.currentStage?.key && 'font-medium text-ink')}>
                      {stage.title}
                    </span>
                    <span className="sr-only">, {statusLabel[stage.status]}</span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-muted">
                {finished ? (
                  'Every required topic is done. Optional topics and projects are still there to deepen your work.'
                ) : roadmap.resume ? (
                  <>
                    {started ? 'Next up: ' : 'Start with: '}
                    <span className="font-medium text-ink">{roadmap.resume.title}</span>
                  </>
                ) : null}
              </p>
              <ButtonLink to={resumeLink} size="sm" className="shrink-0 self-start sm:self-auto">
                {finished ? 'Open roadmap' : started ? 'Continue roadmap' : 'Start roadmap'}
                <ArrowRight aria-hidden />
              </ButtonLink>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">Your roadmap for this path couldn’t be loaded right now.</p>
            <ButtonLink to={roadmapLink} variant="secondary" size="sm" className="self-start">
              Open roadmap
              <ArrowRight aria-hidden />
            </ButtonLink>
          </div>
        )}
      </div>
    </section>
  )
}
