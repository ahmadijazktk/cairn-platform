import { Check, CircleCheck, FileCheck2, Map as MapIcon } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert } from '@/components/ui/Form'
import { Container, ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { assistantLink } from '@/features/assistant/assistantApi'
import { useAuth } from '@/features/auth/authContext'
import type { RedirectState } from '@/features/auth/RouteGuards'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { ResourceRow } from '@/features/resources/ResourceRow'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { NotFoundPage } from '@/pages/StatusPage'
import { formatDate, plural, projectMeta, splitStack, statusLabels, statusTone } from './projectMeta'
import { projectsApi } from './projectsApi'
import { SubmissionForm } from './SubmissionForm'
import type { MyProjectState, ProjectDetail, ProjectStatus, Submission } from './types'

type Detail = { project: ProjectDetail; mine: MyProjectState | null }

export function ProjectDetailPage() {
  const { slug = '' } = useParams()
  const { status, user } = useAuth()
  // Keyed by viewer too, so signing in or out reloads the learner's own state.
  const key = status === 'loading' ? null : `${slug}:${user?.id ?? 'guest'}`
  const detail = useQuery<Detail>(key, (signal) => projectsApi.detail(slug, signal))
  usePageTitle(detail.data?.project.title ?? 'Project')

  if (detail.status === 'error' && detail.error.status === 404) return <NotFoundPage />
  return (
    <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
      <Breadcrumbs items={[{ label: 'Projects', to: routes.projectsCatalog }, { label: detail.data?.project.title ?? 'Project' }]} />
      {detail.status === 'error' ? (
        <LoadError className="mt-8" title="This project didn’t load" message={detail.error.message} onRetry={detail.retry} />
      ) : !detail.data || detail.data.project.slug !== slug ? (
        <div aria-busy className="mt-8 animate-pulse space-y-4">
          <div className="h-10 w-2/3 rounded-lg bg-sunken" />
          <div className="h-4 w-1/2 rounded bg-sunken" />
          <div className="h-48 rounded-2xl bg-sunken" />
        </div>
      ) : (
        <ProjectView data={detail.data} onChange={(mine) => detail.replace({ ...detail.data!, mine })} />
      )}
    </Container>
  )
}

/* ---------- Brief ---------- */

function BriefSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-7">
      <h2 id={id} className="text-label font-medium text-ink-muted uppercase">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Bullets({ items, icon = false }: { items: string[]; icon?: boolean }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
          {icon ? (
            <Check aria-hidden className="mt-1 size-4 shrink-0 text-accent-ink" strokeWidth={2.5} />
          ) : (
            <span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-lavender" />
          )}
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Workspace ---------- */

interface WorkspaceProps {
  project: ProjectDetail
  mine: MyProjectState | null
  busy: string | null
  run: (key: string, action: () => Promise<{ mine: MyProjectState }>) => Promise<void>
  onRemove: () => void
  onAbandon: () => void
}

function WorkspacePanel({ project, mine, busy, run, onRemove, onAbandon }: WorkspaceProps) {
  const { status } = useAuth()
  const location = useLocation()
  const signInState: RedirectState = { from: { pathname: location.pathname, search: location.search } }
  const go = (key: string, next: ProjectStatus) => void run(key, () => projectsApi.setStatus(project.slug, next))

  if (status !== 'authenticated')
    return (
      <>
        <p className="text-sm text-ink-muted">Sign in to add this project to your workspace, tick off tasks and record your submission.</p>
        <ButtonLink to={routes.signIn} state={signInState} className="mt-4 w-full">
          Sign in to start
        </ButtonLink>
      </>
    )

  if (!mine)
    return (
      <>
        <p className="text-sm text-ink-muted">
          Work through {plural(project.milestoneCount, 'milestone')} and {plural(project.taskCount, 'task')} at your own pace. Your progress is saved as you go.
        </p>
        <Button className="mt-4 w-full" disabled={busy !== null} onClick={() => void run('start', () => projectsApi.addToWorkspace(project.slug, true))}>
          {busy === 'start' ? 'Starting…' : 'Start project'}
        </Button>
        <Button variant="secondary" className="mt-2.5 w-full" disabled={busy !== null} onClick={() => void run('save', () => projectsApi.addToWorkspace(project.slug, false))}>
          {busy === 'save' ? 'Saving…' : 'Save for later'}
        </Button>
      </>
    )

  const remaining = mine.total - mine.completed
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className={cn('text-sm font-medium', statusTone[mine.status])}>{statusLabels[mine.status]}</p>
        <p className="text-sm text-ink-muted tabular-nums">
          {mine.completed} of {mine.total} tasks
        </p>
      </div>
      <ProgressBar value={mine.percent} className="mt-3" />
      <p className="mt-3 text-xs text-ink-muted">
        {mine.status === 'completed' && mine.completedAt
          ? `Completed ${formatDate(mine.completedAt)}.`
          : mine.startedAt
            ? `Started ${formatDate(mine.startedAt)} · last worked on ${formatDate(mine.lastActivityAt)}.`
            : `Saved ${formatDate(mine.addedAt)}.`}
      </p>

      <div className="mt-5 flex flex-col gap-2.5">
        {mine.status === 'not-started' && (
          <>
            <Button disabled={busy !== null} onClick={() => go('in-progress', 'in-progress')}>
              {busy === 'in-progress' ? 'Starting…' : 'Start project'}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={onRemove}>
              Remove from workspace
            </Button>
          </>
        )}
        {(mine.status === 'in-progress' || mine.status === 'paused') && (
          <>
            {remaining === 0 ? (
              <Button disabled={busy !== null} onClick={() => go('completed', 'completed')}>
                {busy === 'completed' ? 'Saving…' : 'Mark project complete'}
              </Button>
            ) : (
              <p className="rounded-xl bg-sunken px-3.5 py-2.5 text-[0.8125rem] text-ink-muted">
                {plural(remaining, 'task')} left before you can mark the project complete.
              </p>
            )}
            {mine.status === 'in-progress' ? (
              <Button variant="secondary" disabled={busy !== null} onClick={() => go('paused', 'paused')}>
                {busy === 'paused' ? 'Pausing…' : 'Pause'}
              </Button>
            ) : (
              <Button variant="secondary" disabled={busy !== null} onClick={() => go('in-progress', 'in-progress')}>
                {busy === 'in-progress' ? 'Resuming…' : 'Resume'}
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={onAbandon}>
              Abandon project
            </Button>
          </>
        )}
        {(mine.status === 'completed' || mine.status === 'abandoned') && (
          <Button variant="secondary" disabled={busy !== null} onClick={() => go('in-progress', 'in-progress')}>
            {busy === 'in-progress' ? 'Reopening…' : mine.status === 'completed' ? 'Reopen to keep working' : 'Resume project'}
          </Button>
        )}
      </div>
      {(mine.status === 'in-progress' || mine.status === 'paused') && (
        <ButtonLink to={assistantLink({ mode: 'project', project: project.slug })} variant="ghost" size="sm" className="mt-3 -ml-3">
          Get guidance from the assistant
        </ButtonLink>
      )}
      <Link to={routes.projects} className="mt-4 block text-sm text-ink-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
        All your projects
      </Link>
    </>
  )
}

/* ---------- Milestones ---------- */

interface MilestonesProps {
  project: ProjectDetail
  mine: MyProjectState | null
  busy: string | null
  onTask: (taskKey: string, done: boolean) => void
}

function Milestones({ project, mine, busy, onTask }: MilestonesProps) {
  const done = new Set(mine?.completedTasks)
  const closed = mine?.status === 'completed' || mine?.status === 'abandoned'
  const canTick = Boolean(mine) && !closed

  return (
    <section aria-labelledby="milestones" className="mt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
        <h2 id="milestones" className="text-xl font-semibold tracking-[-0.025em] text-ink">
          Milestones and tasks
        </h2>
        <p className="text-xs text-ink-muted">
          {!mine
            ? 'Add the project to your workspace to tick off tasks.'
            : closed
              ? `This project is ${statusLabels[mine.status].toLowerCase()}. Reopen it to change tasks.`
              : 'Tick a task when you have done it. Working on a task resumes a paused project.'}
        </p>
      </div>
      <ol>
        {project.milestones.map((milestone, index) => {
          const progress = mine?.milestones.find((m) => m.key === milestone.key)
          const complete = progress ? progress.completed === progress.total : false
          return (
            <li key={milestone.key} className="grid gap-x-8 gap-y-4 border-b border-line py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className={cn('text-sm tabular-nums', complete ? 'text-success' : 'text-ink-muted')}>
                    {complete ? <CircleCheck aria-label="Milestone complete" className="inline size-4 align-[-2px]" /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-semibold tracking-[-0.015em] text-ink">{milestone.title}</h3>
                  {progress && (
                    <span className="ml-auto shrink-0 text-xs text-ink-muted tabular-nums">
                      {progress.completed}/{progress.total}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{milestone.summary}</p>
                <h4 className="mt-4 text-label font-medium text-ink-muted uppercase">Guidance</h4>
                <ol className="mt-2 space-y-2">
                  {milestone.guidance.map((step, i) => (
                    <li key={step} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                      <span className="w-4 shrink-0 text-right text-ink-muted tabular-nums">{i + 1}.</span>
                      <span className="min-w-0">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <ul className="self-start rounded-xl ring-1 ring-line">
                {milestone.tasks.map((task) => {
                  const ticked = done.has(task.key)
                  return (
                    <li key={task.key} className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
                      {canTick ? (
                        <button
                          type="button"
                          aria-pressed={ticked}
                          aria-label={ticked ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
                          aria-disabled={busy !== null || undefined}
                          onClick={() => busy === null && onTask(task.key, !ticked)}
                          className={cn(
                            'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md transition-colors',
                            ticked ? 'bg-ink text-canvas' : 'bg-surface ring-1 ring-line-strong hover:ring-ink-muted',
                            busy === task.key && 'animate-pulse',
                          )}
                        >
                          {ticked && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                        </button>
                      ) : (
                        <span
                          aria-label={ticked ? 'Done' : undefined}
                          className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md', ticked ? 'bg-ink/70 text-canvas' : 'ring-1 ring-line')}
                        >
                          {ticked && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className={cn('text-[0.9375rem] font-medium', ticked ? 'text-ink-muted' : 'text-ink')}>{task.title}</p>
                        {task.detail && <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{task.detail}</p>}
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
  )
}

/* ---------- Submission ---------- */

function SubmissionSection({ project, mine, onSaved }: { project: ProjectDetail; mine: MyProjectState; onSaved: () => void }) {
  const submission = useQuery(`${project.slug}:submission`, (signal) => projectsApi.submission(project.slug, signal))
  const current: Submission | null = submission.data?.submission ?? null
  const { hash } = useLocation()
  const loaded = Boolean(submission.data)
  // Links such as "Edit the submission" from the portfolio land on this section once it has loaded.
  useEffect(() => {
    if (loaded && hash === '#submission') document.getElementById('submission')?.scrollIntoView({ block: 'start' })
  }, [loaded, hash])

  return (
    <section aria-labelledby="submission" className="mt-14 scroll-mt-24">
      <div className="border-b border-line pb-3">
        <h2 id="submission" className="flex items-center gap-2 text-xl font-semibold tracking-[-0.025em] text-ink">
          <FileCheck2 aria-hidden className="size-5 text-lavender-ink" />
          Your submission
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          {mine.status === 'not-started'
            ? 'Start the project to record your work.'
            : 'Record where your work lives and what you took from it. You can update it whenever the project changes.'}
        </p>
      </div>
      {mine.status === 'not-started' ? null : submission.status === 'error' ? (
        <LoadError className="mt-6" title="Your submission didn’t load" message={submission.error.message} onRetry={submission.retry} />
      ) : !submission.data ? (
        <div aria-busy className="mt-6 h-64 animate-pulse rounded-2xl bg-sunken" />
      ) : (
        <div className="mt-6 max-w-[48rem]">
          {current && (
            <p className="mb-5 text-xs text-ink-muted">
              Last updated {formatDate(current.updatedAt)}.{' '}
              <Link to={routes.portfolio} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                Manage your portfolio
              </Link>
            </p>
          )}
          <SubmissionForm
            key={project.slug}
            slug={project.slug}
            existing={current}
            suggestedTechnologies={project.technologies}
            onSaved={(saved) => {
              submission.replace({ submission: saved })
              if (!mine.hasSubmission) onSaved()
            }}
          />
        </div>
      )}
    </section>
  )
}

/* ---------- Page ---------- */

function ProjectView({ data, onChange }: { data: Detail; onChange: (mine: MyProjectState | null) => void }) {
  const { project, mine } = data
  const { status } = useAuth()
  const careers = useCareers()
  const careerTitle = careers.data?.find((c) => c.slug === project.career)?.title
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'abandon' | 'remove' | null>(null)

  async function run(key: string, action: () => Promise<{ mine: MyProjectState }>) {
    if (busy) return
    setBusy(key)
    setError(null)
    try {
      onChange((await action()).mine)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    setConfirm(null)
    setBusy('remove')
    setError(null)
    try {
      await projectsApi.remove(project.slug)
      onChange(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const roadmapLink = (career: string, topicKey?: string) =>
    status === 'authenticated' ? `${routes.roadmapFor(career)}${topicKey ? `?topic=${encodeURIComponent(topicKey)}` : ''}` : routes.path(career)

  return (
    <>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="min-w-0">
          <p className="text-sm font-medium text-lavender-ink">{careerTitle ?? 'Project'}</p>
          <h1 className="mt-2 text-h2 font-semibold text-balance text-ink">{project.title}</h1>
          <p className="mt-4 max-w-[44rem] text-lede text-pretty text-ink-muted">{project.summary}</p>
          <p className="mt-4 text-sm text-ink-muted">{projectMeta(project).join(' · ')}</p>
          {project.status === 'archived' && (
            <FormAlert tone="info" className="mt-5 max-w-[44rem]">
              This project has been retired from the library. Your progress and submission are kept and still work here.
            </FormAlert>
          )}

          <div className="mt-10 max-w-[46rem] space-y-8">
            <BriefSection id="overview" title="Overview">
              <p className="text-[0.9375rem] leading-relaxed text-ink">{project.overview}</p>
            </BriefSection>
            <BriefSection id="problem" title="The problem">
              <p className="text-[0.9375rem] leading-relaxed text-ink">{project.problem}</p>
            </BriefSection>
            <BriefSection id="objectives" title="Objectives">
              <Bullets items={project.objectives} icon />
            </BriefSection>
            <BriefSection id="features" title="Required features">
              <Bullets items={project.features} />
            </BriefSection>
            <BriefSection id="technical" title="Technical requirements">
              <Bullets items={project.technicalRequirements} />
            </BriefSection>
            <BriefSection id="stack" title="Suggested stack">
              <dl className="divide-y divide-line rounded-xl ring-1 ring-line">
                {project.stack.map((line) => {
                  const [tool, why] = splitStack(line)
                  return (
                    <div key={line} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                      <dt className="font-mono text-sm font-medium text-ink">{tool}</dt>
                      <dd className="text-sm leading-relaxed text-ink-muted">{why}</dd>
                    </div>
                  )
                })}
              </dl>
              <p className="mt-2 text-xs text-ink-muted">A suggestion, not a rule: equivalent tools are fine if they meet the requirements.</p>
            </BriefSection>
            <div className="grid gap-8 md:grid-cols-2">
              <BriefSection id="deliverables" title="Deliverables">
                <Bullets items={project.deliverables} />
              </BriefSection>
              <BriefSection id="prerequisites" title="Before you start">
                <Bullets items={project.prerequisites} />
              </BriefSection>
            </div>
            <BriefSection id="acceptance" title="Acceptance criteria">
              <p className="mb-3 text-sm text-ink-muted">Check your own work against these before calling it done.</p>
              <Bullets items={project.acceptanceCriteria} icon />
            </BriefSection>
          </div>
        </div>

        <aside className="space-y-6 lg:pt-6">
          <div className="card p-5 lg:sticky lg:top-24">
            <WorkspacePanel
              project={project}
              mine={mine}
              busy={busy}
              run={run}
              onRemove={() => setConfirm('remove')}
              onAbandon={() => setConfirm('abandon')}
            />
            {error && (
              <FormAlert tone="error" className="mt-4">
                {error}
              </FormAlert>
            )}
          </div>

          {(project.stages.length > 0 || project.topics.length > 0) && (
            <div>
              <h2 className="flex items-center gap-2 text-label font-medium text-ink-muted uppercase">
                <MapIcon aria-hidden className="size-3.5" /> On the roadmap
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                {project.stages.map((s) => (
                  <li key={`${s.career}/${s.stageKey}`}>
                    <Link to={roadmapLink(s.career)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      {s.title}
                    </Link>{' '}
                    <span className="text-ink-muted">· stage</span>
                  </li>
                ))}
                {project.topics.map((t) => (
                  <li key={`${t.career}/${t.topicKey}`}>
                    <Link to={roadmapLink(t.career, t.topicKey)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      {t.title}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">Finishing the project does not tick roadmap topics for you; mark them yourself when you are confident.</p>
            </div>
          )}

          {project.skills.length > 0 && (
            <div>
              <h2 className="text-label font-medium text-ink-muted uppercase">Skills you’ll practise</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">{project.skills.join(' · ')}</p>
            </div>
          )}
        </aside>
      </div>

      <Milestones project={project} mine={mine} busy={busy} onTask={(taskKey, done) => void run(taskKey, () => projectsApi.setTask(project.slug, taskKey, done))} />

      {project.resources.length > 0 && (
        <section aria-labelledby="resources" className="mt-14">
          <h2 id="resources" className="border-b border-line pb-3 text-xl font-semibold tracking-[-0.025em] text-ink">
            Helpful resources
          </h2>
          <ul className="card mt-5 divide-y divide-line overflow-hidden">
            {project.resources.map((resource) => (
              <ResourceRow key={resource.slug} resource={resource} compact />
            ))}
          </ul>
        </section>
      )}

      {mine && <SubmissionSection project={project} mine={mine} onSaved={() => onChange({ ...mine, hasSubmission: true })} />}

      <Dialog
        open={confirm === 'abandon'}
        onClose={() => setConfirm(null)}
        title="Abandon this project?"
        description="It moves out of your active projects. Your ticked tasks and any submission are kept, and you can resume it later."
      >
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            Keep working
          </Button>
          <Button
            onClick={() => {
              setConfirm(null)
              void run('abandoned', () => projectsApi.setStatus(project.slug, 'abandoned'))
            }}
          >
            Abandon project
          </Button>
        </div>
      </Dialog>
      <Dialog open={confirm === 'remove'} onClose={() => setConfirm(null)} title="Remove from your workspace?" description="You haven’t started it, so nothing is lost. You can add it again at any time.">
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            Keep it
          </Button>
          <Button onClick={() => void remove()}>Remove</Button>
        </div>
      </Dialog>
    </>
  )
}
