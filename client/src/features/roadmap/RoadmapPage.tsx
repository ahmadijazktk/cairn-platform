import { ArrowUpRight, Map as MapIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormAlert } from '@/components/ui/Form'
import { IconTile } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { useCareers, useRoadmapContent } from '@/features/careers/careersApi'
import { PrimaryPathControl } from '@/features/careers/PrimaryPathControl'
import { careerIcon, fieldTones } from '@/features/careers/taxonomy'
import type { CareerSummary, Roadmap, RoadmapProgress } from '@/features/careers/types'
import { PageShell } from '@/features/dashboard/PageShell'
import { projectsApi } from '@/features/projects/projectsApi'
import { quizzesApi } from '@/features/quizzes/quizzesApi'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { RoadmapOverview } from './RoadmapOverview'
import { RoadmapPreferences } from './RoadmapPreferences'
import { defaultOpenStages, hidesCompletedByDefault, topicElementId, topicState } from './roadmapView'
import { StageSection } from './StageSection'
import { TopicItem } from './TopicItem'
import { useRoadmapProgress } from './useRoadmapProgress'

const headingClass = 'text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-balance text-ink md:text-[2.25rem]'

function RoadmapSkeleton() {
  return (
    <div role="status" aria-label="Loading the roadmap" className="animate-pulse">
      <div className="h-4 w-32 rounded bg-sunken" />
      <div className="mt-4 h-9 w-80 max-w-full rounded-lg bg-sunken" />
      <div className="mt-3 h-4 w-[32rem] max-w-full rounded bg-sunken" />
      <div className="mt-10 h-56 rounded-3xl bg-sunken" />
      <div className="mt-10 space-y-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-sunken" />
        ))}
      </div>
    </div>
  )
}

/** Shown on /dashboard/roadmap before a primary path is chosen: every roadmap, ready to open. */
function ChooseRoadmap() {
  usePageTitle('My Roadmap')
  const careers = useCareers()

  return (
    <PageShell>
      <header className="max-w-[44rem]">
        <p className="text-sm text-ink-muted">My Roadmap</p>
        <h1 className={cn(headingClass, 'mt-2')}>Choose a path to see your roadmap</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-muted md:text-base">
          Each career has its own roadmap, from first steps to portfolio projects. Open any of them to look around;
          make one your primary path when you are ready, and your dashboard will follow your progress on it.
        </p>
        <p className="mt-3 text-sm">
          <Link to={routes.paths} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Compare careers in detail first
          </Link>
          <span className="text-ink-muted"> or </span>
          <Link to={routes.discovery} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            take the career discovery assessment
          </Link>
        </p>
      </header>

      <div className="mt-10">
        {careers.status === 'loading' && <RoadmapSkeleton />}
        {careers.status === 'error' && (
          <LoadError title="The roadmaps couldn’t load" message={careers.error.message} onRetry={careers.retry} />
        )}
        {careers.status === 'ready' && (
          <ul className="card divide-y divide-line overflow-hidden">
            {careers.data.map((career) => (
              <li key={career.slug}>
                <Link
                  to={routes.roadmapFor(career.slug)}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-sunken/60 sm:px-6"
                >
                  <IconTile icon={careerIcon(career.slug)} tone={fieldTones[career.field]} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{career.title}</span>
                    <span className="mt-0.5 block truncate text-sm text-ink-muted">{career.tagline}</span>
                  </span>
                  {career.roadmap && (
                    <span className="hidden shrink-0 text-sm text-ink-muted tabular-nums sm:block">
                      {career.roadmap.stageCount} stages · {career.roadmap.topicCount} topics
                    </span>
                  )}
                  <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-muted group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  )
}

export function RoadmapPage() {
  const user = useCurrentUser()
  const { slug: param } = useParams()
  const slug = param ?? user.profile.careerPath
  if (!slug) return <ChooseRoadmap />
  return <RoadmapScreen key={slug} slug={slug} />
}

function RoadmapScreen({ slug }: { slug: string }) {
  const content = useRoadmapContent(slug)
  const progress = useRoadmapProgress(slug)
  usePageTitle(content.data ? `${content.data.career.title} roadmap` : 'My Roadmap')

  if (content.status === 'error') {
    if (content.error.status === 404) {
      return (
        <PageShell>
          <div className="card flex flex-col items-center px-6 py-16 text-center">
            <IconTile icon={MapIcon} tone="neutral" size="lg" />
            <h1 className="mt-5 text-h3 font-semibold text-ink">We couldn’t find that roadmap</h1>
            <p className="mt-2 max-w-[28rem] text-[0.9375rem] text-ink-muted">It may have moved, or the link is incomplete.</p>
            <ButtonLink to={routes.roadmap} variant="secondary" className="mt-6">
              See all roadmaps
            </ButtonLink>
          </div>
        </PageShell>
      )
    }
    return (
      <PageShell>
        <LoadError title="This roadmap couldn’t load" message={content.error.message} onRetry={content.retry} />
      </PageShell>
    )
  }
  if (progress.status === 'error') {
    return (
      <PageShell>
        <LoadError title="Your progress couldn’t load" message={progress.error} onRetry={progress.retry} />
      </PageShell>
    )
  }
  if (content.status === 'loading' || progress.status === 'loading') {
    return (
      <PageShell>
        <RoadmapSkeleton />
      </PageShell>
    )
  }

  return (
    <RoadmapView
      career={content.data.career}
      roadmap={content.data.roadmap}
      progress={progress.progress}
      state={progress}
    />
  )
}

interface RoadmapViewProps {
  career: CareerSummary
  roadmap: Roadmap
  progress: RoadmapProgress
  state: ReturnType<typeof useRoadmapProgress>
}

function RoadmapView({ career, roadmap, progress, state }: RoadmapViewProps) {
  // Read from the signed-in user so switching paths updates the page immediately.
  const isPrimary = useCurrentUser().profile.careerPath === career.slug
  // Quizzes and the learner's results for this roadmap: optional extras, so a failed load just hides them.
  const quizzes = useQuery(career.slug, (signal) => quizzesApi.roadmap(career.slug, signal)).data
  const projects = useQuery(career.slug, (signal) => projectsApi.roadmap(career.slug, signal)).data
  const [searchParams] = useSearchParams()
  const linkedTopic = searchParams.get('topic')
  const linkedStage = linkedTopic
    ? roadmap.stages.find((stage) => stage.topics.some((topic) => topic.key === linkedTopic))?.key
    : undefined

  const [openStages, setOpenStages] = useState<Set<string> | null>(() =>
    linkedStage ? new Set([...defaultOpenStages(roadmap, progress), linkedStage]) : null,
  )
  const [openTopics, setOpenTopics] = useState<Set<string>>(() => new Set(linkedStage && linkedTopic ? [linkedTopic] : []))
  const [filter, setFilter] = useState<'all' | 'remaining' | null>(null)
  const [focus, setFocus] = useState<{ key: string; n: number } | null>(() =>
    linkedStage && linkedTopic ? { key: linkedTopic, n: 0 } : null,
  )
  const scrolled = useRef<{ key: string; n: number } | null>(null)

  useEffect(() => {
    if (!focus || scrolled.current === focus) return
    scrolled.current = focus
    document.getElementById(topicElementId(focus.key))?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focus])

  const stagesOpen = openStages ?? defaultOpenStages(roadmap, progress)
  const activeFilter = filter ?? (hidesCompletedByDefault(progress.preferences.startingLevel) ? 'remaining' : 'all')
  const completed = new Set(progress.completedTopics.map((item) => item.topicKey))
  const titles = new Map(roadmap.stages.flatMap((stage) => stage.topics.map((topic) => [topic.key, topic.title] as const)))

  const toggleStage = (key: string) => {
    const next = new Set(stagesOpen)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setOpenStages(next)
  }
  const toggleTopic = (key: string) =>
    setOpenTopics((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const jumpTo = (topicKey: string) => {
    const stage = roadmap.stages.find((item) => item.topics.some((topic) => topic.key === topicKey))
    if (!stage) return
    setOpenStages(new Set(stagesOpen).add(stage.key))
    setOpenTopics((current) => new Set(current).add(topicKey))
    if (activeFilter === 'remaining' && completed.has(topicKey)) setFilter('all')
    setFocus((current) => ({ key: topicKey, n: (current?.n ?? 0) + 1 }))
  }

  const allOpen = roadmap.stages.every((stage) => stagesOpen.has(stage.key))

  return (
    <PageShell>
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[46rem]">
          <p className="text-sm text-ink-muted">{isPrimary ? 'My Roadmap' : 'Exploring a roadmap'}</p>
          <h1 className={cn(headingClass, 'mt-2')}>{career.title}</h1>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted md:text-base">{career.summary}</p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Link
              to={routes.path(career.slug)}
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              Read the career guide
            </Link>
            <Link
              to={`${routes.resources}?path=${career.slug}`}
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              Learning resources
            </Link>
            {!isPrimary && (
              <Link
                to={routes.roadmap}
                className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
              >
                Back to my roadmap
              </Link>
            )}
          </p>
        </div>
        <div className="shrink-0">
          <PrimaryPathControl slug={career.slug} title={career.title} />
        </div>
      </header>

      <div className="mt-10 space-y-8">
        <RoadmapOverview roadmap={roadmap} progress={progress} onResume={jumpTo} />

        {state.actionError && (
          <FormAlert tone="error" title="That change wasn’t saved">
            {state.actionError}{' '}
            <button type="button" onClick={state.dismissError} className="font-medium text-ink underline underline-offset-4">
              Dismiss
            </button>
          </FormAlert>
        )}
        {progress.retiredCompletions > 0 && (
          <FormAlert tone="info" title="Your record includes topics that were retired">
            This roadmap has been updated since you completed {progress.retiredCompletions}{' '}
            {progress.retiredCompletions === 1 ? 'topic' : 'topics'}. They are still saved to your account but no longer
            count towards your progress.
          </FormAlert>
        )}

        <RoadmapPreferences preferences={progress.preferences} saving={state.savingPreferences} onSave={state.savePreferences} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 font-semibold text-ink">
            {roadmap.stageCount} stages · {roadmap.topicCount} topics
            {roadmap.optionalTopicCount > 0 && (
              <span className="font-normal text-ink-muted"> + {roadmap.optionalTopicCount} optional</span>
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show topics" className="flex rounded-full bg-sunken p-1 text-sm">
              {(['all', 'remaining'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={activeFilter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 font-medium transition-colors',
                    activeFilter === value ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {value === 'all' ? 'All topics' : 'Remaining'}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpenStages(allOpen ? new Set() : new Set(roadmap.stages.map((stage) => stage.key)))}
            >
              {allOpen ? 'Collapse all' : 'Expand all'}
            </Button>
          </div>
        </div>

        <ol aria-label="Roadmap stages">
          {roadmap.stages.map((stage, index) => {
            const stageProgress = progress.stages.find((item) => item.key === stage.key) ?? {
              key: stage.key,
              status: 'not-started' as const,
              completed: 0,
              total: stage.topics.filter((topic) => !topic.optional).length,
              optionalCompleted: 0,
              optionalTotal: 0,
              remainingHours: 0,
            }
            const visible = stage.topics.filter((topic) => activeFilter === 'all' || !completed.has(topic.key))
            return (
              <StageSection
                key={stage.key}
                stage={stage}
                index={index}
                last={index === roadmap.stages.length - 1}
                progress={stageProgress}
                current={progress.currentStageKey === stage.key}
                open={stagesOpen.has(stage.key)}
                hiddenCount={stage.topics.length - visible.length}
                onToggle={() => toggleStage(stage.key)}
                quizzes={quizzes}
                projects={projects}
              >
                {visible.length === 0 ? (
                  <li className="py-3 text-sm text-ink-muted">Every topic in this stage is complete.</li>
                ) : (
                  visible.map((topic) => (
                    <TopicItem
                      key={topic.key}
                      career={career.slug}
                      topic={topic}
                      state={topicState(topic.key, completed, progress)}
                      pending={state.pendingTopics.has(topic.key)}
                      open={openTopics.has(topic.key)}
                      prerequisites={topic.prerequisites.map((key) => ({
                        key,
                        title: titles.get(key) ?? key,
                        done: completed.has(key),
                      }))}
                      onToggleOpen={() => toggleTopic(topic.key)}
                      onSetDone={(done) => void state.setTopic(topic.key, done)}
                      onJumpTo={jumpTo}
                      quizzes={quizzes}
                      projects={projects}
                    />
                  ))
                )}
              </StageSection>
            )
          })}
        </ol>
      </div>
    </PageShell>
  )
}
