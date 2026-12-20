import { Check, CircleCheck, ExternalLink, GraduationCap, Map as MapIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert } from '@/components/ui/Form'
import { Container, ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import type { RedirectState } from '@/features/auth/RouteGuards'
import { useRoadmapContent } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { linkDomain } from '@/features/resources/types'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { NotFoundPage } from '@/pages/StatusPage'
import { coursesApi } from './coursesApi'
import { courseMeta } from './courseMeta'
import type { CourseDetail, CourseProgress, CourseProgressEnrolled } from './types'

export function CourseDetailPage() {
  const { slug = '' } = useParams()
  const course = useQuery(slug, (signal) => coursesApi.detail(slug, signal))
  usePageTitle(course.data?.title ?? 'Course')

  if (course.status === 'error' && course.error.status === 404) return <NotFoundPage />
  return (
    <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
      <Breadcrumbs items={[{ label: 'Courses', to: routes.coursesCatalog }, { label: course.data?.title ?? 'Course' }]} />
      {course.status === 'error' ? (
        <LoadError className="mt-8" title="This course didn’t load" message={course.error.message} onRetry={course.retry} />
      ) : !course.data || course.data.slug !== slug ? (
        <div aria-busy className="mt-8 animate-pulse space-y-4">
          <div className="h-10 w-2/3 rounded-lg bg-sunken" />
          <div className="h-4 w-1/2 rounded bg-sunken" />
          <div className="h-40 rounded-2xl bg-sunken" />
        </div>
      ) : (
        <CourseView course={course.data} />
      )}
    </Container>
  )
}

function CourseView({ course }: { course: CourseDetail }) {
  const { status, user } = useAuth()
  const location = useLocation()
  const progressKey = status === 'authenticated' && user ? `${course.slug}:${user.id}` : null
  const progress = useQuery<CourseProgress>(progressKey, (signal) => coursesApi.progress(course.slug, signal))
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)

  // Roadmap topic names for lesson hints, from the course's first career (cached per session).
  const roadmap = useRoadmapContent(course.careers[0] ?? null)
  const topicTitles = new Map(roadmap.data?.roadmap.stages.flatMap((s) => s.topics.map((t) => [t.key, t.title] as const)) ?? [])

  const enrolled: CourseProgressEnrolled | null = progress.data?.enrolled ? progress.data : null
  const done = new Set(enrolled?.completedLessons.map((c) => c.lessonKey))

  async function run(key: string, action: () => Promise<CourseProgress>) {
    if (busy) return
    setBusy(key)
    setError(null)
    try {
      progress.replace(await action())
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const signInState: RedirectState = { from: { pathname: location.pathname, search: location.search } }
  const providerSite = linkDomain(course.url)

  return (
    <>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="min-w-0">
          <p className="text-sm font-medium text-lavender-ink">
            {course.arrangedBy === 'cairn' ? `${course.provider} material, arranged by CAIRN` : course.provider}
          </p>
          <h1 className="mt-2 text-h2 font-semibold text-balance text-ink">{course.title}</h1>
          <p className="mt-4 max-w-[44rem] text-lede text-pretty text-ink-muted">{course.description}</p>
          <p className="mt-4 text-sm text-ink-muted">{courseMeta(course).join(' · ')}</p>

          <section aria-labelledby="objectives" className="mt-10">
            <h2 id="objectives" className="text-label font-medium text-ink-muted uppercase">
              What you’ll learn
            </h2>
            <ul className="mt-3 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {course.objectives.map((objective) => (
                <li key={objective} className="flex gap-2.5 text-[0.9375rem] text-ink">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-accent-ink" strokeWidth={2.5} />
                  {objective}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:pt-6">
          <div className="card p-5">
            {status !== 'authenticated' ? (
              <>
                <p className="text-sm text-ink-muted">Sign in to enroll, keep your place and tick off lessons.</p>
                <ButtonLink to={routes.signIn} state={signInState} className="mt-4 w-full">
                  Sign in to enroll
                </ButtonLink>
              </>
            ) : progress.status === 'error' ? (
              <p className="text-sm text-ink-muted">
                Your progress didn’t load.{' '}
                <button type="button" onClick={progress.retry} className="text-ink underline underline-offset-4">
                  Try again
                </button>
              </p>
            ) : !progress.data ? (
              <div aria-busy className="h-24 animate-pulse rounded-xl bg-sunken" />
            ) : enrolled ? (
              <>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-medium text-ink">
                    {enrolled.status === 'completed' ? 'Course complete' : 'Your progress'}
                  </p>
                  <p className="text-sm text-ink-muted tabular-nums">
                    {enrolled.completed} of {enrolled.total} lessons
                  </p>
                </div>
                <ProgressBar value={enrolled.percent} className="mt-3" />
                {enrolled.resume ? (
                  <a
                    href={enrolled.resume.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-sunken px-4 py-3 text-sm hover:bg-sunken/70"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs text-ink-muted">{enrolled.completed ? 'Continue with' : 'Start with'}</span>
                      <span className="block truncate font-medium text-ink">{enrolled.resume.title}</span>
                    </span>
                    <ExternalLink aria-hidden className="size-4 shrink-0 text-ink-muted" />
                    <span className="sr-only">(opens {providerSite} in a new tab)</span>
                  </a>
                ) : (
                  <p className="mt-5 flex items-center gap-2 text-sm text-success">
                    <CircleCheck aria-hidden className="size-4" /> Every lesson is marked complete.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="text-sm text-ink-muted">
                  Enroll to save this course to your dashboard and track the lessons you finish.
                </p>
                <Button className="mt-4 w-full" disabled={busy !== null} onClick={() => void run('enroll', () => coursesApi.enroll(course.slug))}>
                  {busy === 'enroll' ? 'Enrolling…' : 'Enroll for free'}
                </Button>
              </>
            )}
            <a
              href={course.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-ink-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
            >
              Course home on {providerSite}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          </div>
          {error && (
            <FormAlert tone="error" className="mt-3">
              {error}
            </FormAlert>
          )}
        </aside>
      </div>

      <section aria-labelledby="modules" className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
          <h2 id="modules" className="text-xl font-semibold tracking-[-0.025em] text-ink">
            Modules and lessons
          </h2>
          {enrolled && (
            <p className="text-xs text-ink-muted">Tick a lesson once you’ve finished it on the provider’s site.</p>
          )}
        </div>
        <ol className="mt-2">
          {course.modules.map((module, moduleIndex) => {
            const moduleProgress = enrolled?.modules.find((m) => m.key === module.key)
            return (
              <li key={module.key} className="border-b border-line py-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-semibold tracking-[-0.015em] text-ink">
                    <span className="mr-2 text-ink-muted tabular-nums">{String(moduleIndex + 1).padStart(2, '0')}</span>
                    {module.title}
                  </h3>
                  {moduleProgress && (
                    <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                      {moduleProgress.completed}/{moduleProgress.total}
                    </span>
                  )}
                </div>
                {module.summary && <p className="mt-1 text-sm text-ink-muted sm:pl-8">{module.summary}</p>}
                <ul className="mt-3 sm:pl-8">
                  {module.lessons.map((lesson) => {
                    const complete = done.has(lesson.key)
                    const pending = busy === lesson.key
                    const topics = lesson.topics.filter((t) => t.career === course.careers[0] && topicTitles.has(t.topicKey))
                    return (
                      <li key={lesson.key} className="flex items-start gap-3 py-2.5">
                        {enrolled ? (
                          <button
                            type="button"
                            aria-pressed={complete}
                            aria-label={complete ? `Mark “${lesson.title}” as not complete` : `Mark “${lesson.title}” as complete`}
                            aria-disabled={busy !== null || undefined}
                            onClick={() =>
                              void run(lesson.key, () =>
                                complete
                                  ? coursesApi.uncompleteLesson(course.slug, lesson.key)
                                  : coursesApi.completeLesson(course.slug, lesson.key),
                              )
                            }
                            className={cn(
                              'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md transition-colors',
                              complete ? 'bg-ink text-canvas' : 'bg-surface ring-1 ring-line-strong hover:ring-ink-muted',
                              pending && 'animate-pulse',
                            )}
                          >
                            {complete && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                          </button>
                        ) : (
                          <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-line-strong" />
                        )}
                        <div className="min-w-0">
                          <a
                            href={lesson.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(
                              'font-medium underline decoration-transparent underline-offset-4 hover:decoration-line-strong',
                              complete ? 'text-ink-muted' : 'text-ink',
                            )}
                          >
                            {lesson.title}
                            <ExternalLink aria-hidden className="ml-1.5 inline size-3.5 align-[-1px] text-ink-muted" />
                            <span className="sr-only"> (opens {linkDomain(lesson.url)} in a new tab)</span>
                          </a>
                          {lesson.summary && <p className="mt-0.5 text-sm text-ink-muted">{lesson.summary}</p>}
                          {topics.length > 0 && (
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                              <MapIcon aria-hidden className="size-3.5" />
                              Roadmap:
                              {topics.map((t, i) => (
                                <span key={t.topicKey}>
                                  {status === 'authenticated' ? (
                                    <Link
                                      to={`${routes.roadmapFor(t.career)}?topic=${t.topicKey}`}
                                      className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
                                    >
                                      {topicTitles.get(t.topicKey)}
                                    </Link>
                                  ) : (
                                    topicTitles.get(t.topicKey)
                                  )}
                                  {i < topics.length - 1 && ','}
                                </span>
                              ))}
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="mt-8 flex flex-col gap-4 text-xs leading-relaxed text-ink-muted sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-[40rem]">
          <GraduationCap aria-hidden className="mr-1.5 inline size-3.5 align-[-2px]" />
          Lessons open on {providerSite}. Ticking a lesson records your own progress here; CAIRN cannot see what you
          complete on the provider’s site, and course progress does not mark roadmap topics complete for you.
        </p>
        {enrolled && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setConfirmLeave(true)}>
            Leave this course
          </Button>
        )}
      </div>

      <Dialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Leave this course?"
        description={`Your ${enrolled?.completed ?? 0} completed lesson${enrolled?.completed === 1 ? '' : 's'} will be cleared. You can enroll again later, but you would start from zero.`}
      >
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            Stay enrolled
          </Button>
          <Button
            disabled={busy !== null}
            onClick={() => {
              setConfirmLeave(false)
              void run('leave', () => coursesApi.unenroll(course.slug))
            }}
          >
            Leave course
          </Button>
        </div>
      </Dialog>
    </>
  )
}
