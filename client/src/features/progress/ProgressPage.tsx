import { ArrowRight, Bell, Flag, Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { LoadError } from '@/features/careers/LoadError'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LogSessionDialog } from '@/features/dashboard/LogSessionDialog'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatDayMonth, formatMinutes, formatRelativeDay } from '@/lib/dates'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { GoalsDialog } from './GoalsDialog'
import { activityLabels, plural, progressApi, streakMessage } from './progressApi'
import { StreakFigure, TargetRow, TodayGoal, WeekStrip } from './ProgressParts'
import type { Activity, LearningOverview, NextReminder } from './types'

const milestoneKinds = new Set(['milestone', 'course', 'project', 'submission'])

function ActivityRow({ activity, today }: { activity: Activity; today: string }) {
  const big = milestoneKinds.has(activity.kind)
  const body = (
    <>
      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', big ? 'bg-lavender' : 'bg-ink/70')} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[0.6875rem] font-medium tracking-wide text-ink-muted uppercase">{activityLabels[activity.kind]}</span>
        <span className="block truncate text-[0.9375rem] text-ink">{activity.label}</span>
      </span>
      <span className="shrink-0 text-right text-[0.8125rem] text-ink-muted">
        {formatRelativeDay(activity.date, today)}
        {activity.minutes ? <span className="block">{formatMinutes(activity.minutes)}</span> : null}
      </span>
    </>
  )
  return (
    <li>
      {activity.link ? (
        <Link to={activity.link} className="-mx-3 flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-ink/[0.04]">
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 py-3">{body}</div>
      )}
    </li>
  )
}

/** Recent activity, with older pages loaded on request. */
function ActivityLog({ data }: { data: LearningOverview }) {
  const [extra, setExtra] = useState<Activity[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(data.totals.activities > data.recent.length || data.recent.length === 8)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const more = async () => {
    setLoading(true)
    setError(null)
    try {
      // Page 1 of the full list starts with the items already shown.
      const next = await progressApi.activities(page)
      const shown = new Set([...data.recent, ...extra].map((a) => a.id))
      setExtra((e) => [...e, ...next.activities.filter((a) => !shown.has(a.id))])
      setPage(page + 1)
      setHasMore(next.hasMore)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load more.')
    } finally {
      setLoading(false)
    }
  }

  const items = [...data.recent, ...extra]
  if (!items.length)
    return (
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        Nothing yet. Completing a roadmap topic, a course lesson, a quiz or a project task shows up here, and so does a study session you log. Opening a page doesn’t count.
      </p>
    )
  return (
    <>
      <ul className="mt-1 divide-y divide-line">
        {items.map((a) => (
          <ActivityRow key={a.id} activity={a} today={data.today} />
        ))}
      </ul>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {hasMore && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={more} disabled={loading}>
          {loading && <Spinner />}
          Show earlier activity
        </Button>
      )}
    </>
  )
}

const reminderText = (r: NextReminder, today: string) => `${formatRelativeDay(r.date, today)} at ${r.time}`

export function ProgressPage() {
  usePageTitle('Progress')
  const { status, data, error, retry, replace } = useQuery('overview', (signal) => progressApi.overview(signal))
  const [dialog, setDialog] = useState<'goals' | 'log' | null>(null)

  if (status === 'loading' && !data)
    return (
      <PageShell>
        <div role="status" aria-label="Loading your progress" className="animate-pulse space-y-6">
          <div className="h-9 w-56 rounded-lg bg-sunken" />
          <div className="h-64 rounded-3xl bg-sunken" />
          <div className="h-80 rounded-3xl bg-sunken" />
        </div>
      </PageShell>
    )
  if (status === 'error' || !data)
    return (
      <PageShell>
        <LoadError title="Your progress couldn’t load" message={error?.message ?? 'Please try again.'} onRetry={retry} />
      </PageShell>
    )

  const reload = () => progressApi.overview().then(replace, () => undefined)
  const { week, streak, goals, achievements } = data
  const anyGoal = Boolean(goals.dailyMinutes || week.goal.targets.length)

  return (
    <PageShell>
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Progress</h1>
          <p className="mt-1.5 max-w-[40rem] text-[0.9375rem] text-ink-muted">{streakMessage(streak)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setDialog('goals')}>
            <Target aria-hidden />
            {anyGoal ? 'Edit goals' : 'Set goals'}
          </Button>
          <Button onClick={() => setDialog('log')}>
            <Plus aria-hidden />
            Log session
          </Button>
        </div>
      </header>

      {goals.paused && (
        <FormAlert tone="info" title="Your goals are paused" className="mt-6">
          Your targets are kept, but they aren’t tracked and reminders are off.{' '}
          <button type="button" onClick={() => setDialog('goals')} className="font-medium text-ink underline underline-offset-4">
            Resume them
          </button>
        </FormAlert>
      )}

      <section aria-labelledby="week-heading" className="card mt-8 overflow-hidden">
        <div className="grid md:grid-cols-[15rem_minmax(0,1fr)] md:divide-x md:divide-line">
          <div className="border-b border-line p-6 md:border-b-0 md:p-7">
            <StreakFigure streak={streak} />
            <p className="mt-5 text-[0.8125rem] leading-relaxed text-ink-muted">
              A day counts when you complete something. Days follow your time zone, {data.timezone.replace(/_/g, ' ')}.
            </p>
          </div>
          <div className="min-w-0 p-6 md:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="week-heading" className="font-semibold text-ink">
                This week
              </h2>
              <p className="text-[0.8125rem] text-ink-muted">
                {formatDayMonth(week.weekStart)} – {formatDayMonth(week.weekEnd)} · {plural(week.activeDays, 'active day')} · {plural(week.activities, 'activity', 'activities')}
                {week.minutes > 0 && ` · ${formatMinutes(week.minutes)}`}
              </p>
            </div>
            <div className="mt-4">
              <WeekStrip week={week} today={data.today} />
            </div>
            <div className="mt-6">
              <TodayGoal today={week.today} paused={goals.paused} />
            </div>
            {week.goal.targets.length > 0 && !goals.paused ? (
              <div className="mt-6 border-t border-line pt-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-ink">Weekly goal</h3>
                  {week.goal.met && <span className="text-xs font-medium text-success">Met this week</span>}
                </div>
                <ul className="mt-3 space-y-4">
                  {week.goal.targets.map((t) => (
                    <TargetRow key={t.id} target={t} />
                  ))}
                </ul>
                {data.goalWeeks > 0 && <p className="mt-4 text-[0.8125rem] text-ink-muted">Weekly goal met {plural(data.goalWeeks, 'time')} so far.</p>}
              </div>
            ) : (
              !goals.paused && (
                <p className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">
                  No weekly targets yet.{' '}
                  <button type="button" onClick={() => setDialog('goals')} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    Set a few
                  </button>{' '}
                  — for example three roadmap topics and two lessons a week.
                </p>
              )
            )}
          </div>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="activity-heading" className="card min-w-0 p-6 md:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="activity-heading" className="font-semibold text-ink">
              Completed learning
            </h2>
            <p className="text-[0.8125rem] text-ink-muted">
              {plural(data.totals.activities, 'activity', 'activities')} on {plural(data.totals.activeDays, 'day')}
              {data.totals.minutes > 0 && ` · ${formatMinutes(data.totals.minutes)} logged`}
            </p>
          </div>
          <ActivityLog key={data.recent.map((a) => a.id).join()} data={data} />
        </section>

        <aside className="min-w-0 space-y-8">
          <section id="achievements" aria-labelledby="achievements-heading" className="scroll-mt-24">
            <h2 id="achievements-heading" className="font-semibold text-ink">
              Achievements
            </h2>
            {achievements.earned.length ? (
              <ol className="mt-3 space-y-3">
                {achievements.earned.map((a) => (
                  <li key={a.key} className="flex gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lavender/20 text-lavender-ink">
                      <Flag aria-hidden className="size-3.5" strokeWidth={2} />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-ink">{a.title}</span>
                      <span className="block text-xs text-ink-muted">
                        {a.description} · {formatDayMonth(a.date)}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">None yet. They come from real milestones, like your first finished topic or a week of steady learning.</p>
            )}
            {achievements.remaining.length > 0 && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-ink-muted hover:text-ink">Still ahead ({achievements.remaining.length})</summary>
                <ul className="mt-2 space-y-1.5 text-[0.8125rem] text-ink-muted">
                  {achievements.remaining.map((a) => (
                    <li key={a.key}>
                      <span className="text-ink">{a.title}</span> — {a.description}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section aria-labelledby="reminder-heading" className="border-t border-line pt-6">
            <h2 id="reminder-heading" className="flex items-center gap-2 font-semibold text-ink">
              <Bell aria-hidden className="size-4" strokeWidth={1.85} />
              Reminders
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              {data.nextReminder ? `Next planned learning time: ${reminderText(data.nextReminder, data.today)}.` : goals.paused ? 'Off while your goals are paused.' : 'No planned learning time set.'}
            </p>
            <Link to={routes.notificationSettings} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              {data.nextReminder ? 'Change reminders' : 'Plan a learning time'}
            </Link>
          </section>

          <section aria-labelledby="partners-heading" className="border-t border-line pt-6">
            <h2 id="partners-heading" className="font-semibold text-ink">
              Accountability
            </h2>
            <p className="mt-2 text-sm text-ink-muted">Learning alongside someone helps. Partners see each other’s streak and weekly progress, nothing more.</p>
            <ButtonLink to={routes.partners} variant="ghost" size="sm" className="-ml-4 mt-1">
              Your partners
              <ArrowRight aria-hidden />
            </ButtonLink>
          </section>
        </aside>
      </div>

      {dialog === 'goals' && <GoalsDialog open onClose={() => setDialog(null)} goals={goals} onSaved={() => void reload()} />}
      {dialog === 'log' && <LogSessionDialog open onClose={() => setDialog(null)} onLogged={() => void reload()} suggestions={[]} />}
    </PageShell>
  )
}
