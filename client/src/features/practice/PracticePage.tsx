import { ArrowRight, ArrowUpRight, Bookmark, History, Play, Plus, RotateCw, Sparkles, Target } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { Pagination } from '@/components/ui/Filters'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { formatDate, timeAgo } from '@/features/community/meta'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { difficultyLabels, durationLabel, practiceApi, practiceRoutes } from './practiceApi'
import type { PracticeSources, PracticeStats, Recommendation } from './types'

/* ---------- Building blocks ---------- */

function SectionTitle({ id, title, hint, action }: { id: string; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div>
        <h2 id={id} className="text-[1.125rem] font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-[0.875rem] text-ink-muted">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

function Skeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="mt-4 animate-pulse space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 rounded-lg bg-sunken" />
      ))}
    </div>
  )
}

function Retry({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <p className="mt-3 text-sm text-danger">
      {text}{' '}
      <button type="button" onClick={onRetry} className="font-medium underline underline-offset-4">
        Try again
      </button>
    </p>
  )
}

/** Generator link prefilled from a recommendation or picked topics. */
function generatorLink(opts: { topics?: string[]; roadmap?: string[]; career?: string | null; difficulty?: string | null }) {
  const p = new URLSearchParams()
  if (opts.topics?.length) p.set('topics', opts.topics.join('|'))
  if (opts.roadmap?.length) p.set('roadmap', opts.roadmap.join(','))
  if (opts.career) p.set('career', opts.career)
  if (opts.difficulty) p.set('difficulty', opts.difficulty)
  const q = p.toString()
  return q ? `${practiceRoutes.create}?${q}` : practiceRoutes.create
}

/* ---------- Continue ---------- */

function ContinueSection() {
  const { status, data, retry } = useQuery('practice-open', (signal) => practiceApi.sessions({ status: 'in-progress' }, signal))
  if (status === 'loading' && !data) return <Skeleton rows={1} label="Loading sessions in progress" />
  if (status === 'error') return <Retry text="Sessions in progress couldn’t load." onRetry={retry} />
  const items = data?.items ?? []
  if (!items.length) return null
  return (
    <section aria-labelledby="continue-heading" className="mb-12">
      <SectionTitle id="continue-heading" title="Continue practising" />
      <ul className="mt-4 space-y-2">
        {items.slice(0, 4).map((s) => (
          <li key={s.id}>
            <Link to={practiceRoutes.session(s.id)} className="group flex items-center gap-4 rounded-xl bg-ink px-5 py-4 text-canvas transition-[translate] hover:-translate-y-px">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas/10">
                <Play aria-hidden className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.title}</span>
                <span className="mt-0.5 block text-[0.8125rem] text-canvas/70">
                  {s.answered} of {s.total} answered · {s.expired ? 'time is up: open it to see your results' : s.duration ? `${durationLabel(s.duration)} timer` : 'untimed'} · {timeAgo(s.updatedAt)}
                </span>
              </span>
              <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-canvas/15 sm:block" aria-hidden>
                <span className="block h-full bg-lavender" style={{ width: `${(s.answered / Math.max(1, s.total)) * 100}%` }} />
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- Recommended ---------- */

function RecommendationRow({ r, n }: { r: Recommendation; n: number }) {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const body = (
    <>
      <span className="font-mono text-[0.8125rem] text-lavender-ink">{String(n).padStart(2, '0')}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9688rem] font-medium text-ink">{r.title}</span>
        <span className="mt-0.5 block text-[0.8438rem] leading-relaxed text-ink-muted">{r.reason}</span>
        {error && <span className="mt-1 block text-[0.8125rem] text-danger">{error}</span>}
      </span>
      {pending ? <Spinner className="mt-1 text-ink-muted" /> : <ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink" />}
    </>
  )
  const rowClass = 'group -mx-3 flex w-[calc(100%+1.5rem)] items-start gap-4 rounded-lg px-3 py-4 text-left transition-colors hover:bg-ink/[0.035]'
  if (r.kind === 'missed')
    return (
      <li>
        <button
          type="button"
          className={rowClass}
          disabled={pending}
          onClick={async () => {
            setPending(true)
            setError(null)
            try {
              const { setId } = await practiceApi.reviewSet()
              navigate(practiceRoutes.set(setId))
            } catch (err) {
              setError(err instanceof ApiError ? err.message : 'Couldn’t make the review set.')
              setPending(false)
            }
          }}
        >
          {body}
        </button>
      </li>
    )
  return (
    <li>
      <Link to={generatorLink({ topics: r.roadmapTopics.length ? [] : r.topics, roadmap: r.roadmapTopics, career: r.career, difficulty: r.difficulty })} className={rowClass}>
        {body}
      </Link>
    </li>
  )
}

function RecommendedSection({ hasPractice }: { hasPractice: boolean }) {
  const { status, data, retry } = useQuery('practice-recs', (signal) => practiceApi.recommendations(signal))
  return (
    <section aria-labelledby="recs-heading" className="mb-12">
      <SectionTitle id="recs-heading" title="Recommended for you" hint="From your answers, your review schedule and your roadmap." />
      {status === 'loading' && !data ? (
        <Skeleton rows={2} label="Loading recommendations" />
      ) : status === 'error' ? (
        <Retry text="Recommendations couldn’t load." onRetry={retry} />
      ) : data?.recommendations.length ? (
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {data.recommendations.map((r, i) => (
            <RecommendationRow key={r.id} r={r} n={i + 1} />
          ))}
        </ol>
      ) : (
        <p className="mt-3 max-w-[38rem] text-[0.9375rem] leading-relaxed text-ink-muted">
          {hasPractice
            ? 'Nothing is due right now. Recommendations appear as topics come up for review and as you complete roadmap topics.'
            : 'Recommendations appear once you’ve practised a little, or completed topics on your roadmap. Every answer you submit shapes them.'}
        </p>
      )}
    </section>
  )
}

/* ---------- From your learning progress ---------- */

function FromProgressSection({ sources }: { sources: { status: string; data: PracticeSources | null; retry: () => void } }) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  if (sources.status === 'loading' && !sources.data) return <Skeleton rows={2} label="Loading your roadmap" />
  if (sources.status === 'error') return <Retry text="Your roadmap couldn’t load." onRetry={sources.retry} />
  const data = sources.data
  const done = (data?.roadmap?.stages ?? []).flatMap((s) => s.topics.filter((t) => t.done).map((t) => ({ ...t, stage: s.title })))
  const lessons = (data?.courses ?? []).flatMap((c) => c.modules.flatMap((m) => m.lessons.filter((l) => l.done).map((l) => ({ ...l, course: c.title }))))
  const careerTitle = data?.careers.find((c) => c.slug === data.roadmap?.career)?.title

  return (
    <section aria-labelledby="progress-heading" className="mb-12">
      <SectionTitle id="progress-heading" title="Practise from your learning progress" hint={careerTitle ? `Topics you’ve completed on the ${careerTitle} roadmap.` : undefined} />
      {done.length ? (
        <>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Completed roadmap topics">
            {done.slice(-16).map((t) => {
              const on = picked.has(t.key)
              return (
                <li key={t.key}>
                  <button
                    type="button"
                    aria-pressed={on}
                    title={t.stage}
                    onClick={() => {
                      const next = new Set(picked)
                      if (on) next.delete(t.key)
                      else next.add(t.key)
                      setPicked(next)
                    }}
                    className={cn('rounded-md px-2.5 py-1.5 text-[0.8438rem] ring-1 transition-[background-color,box-shadow]', on ? 'bg-ink text-canvas ring-ink' : 'bg-surface text-ink ring-line hover:ring-line-strong')}
                  >
                    {t.title}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ButtonLink to={generatorLink({ roadmap: picked.size ? [...picked] : done.slice(-5).map((t) => t.key), career: data?.roadmap?.career })} variant="secondary" size="sm">
              <Target aria-hidden />
              {picked.size ? `Practise ${picked.size} topic${picked.size === 1 ? '' : 's'}` : 'Practise your latest topics'}
            </ButtonLink>
            <span className="text-[0.8125rem] text-ink-muted">Choose topics, or practise the five most recent.</span>
          </div>
        </>
      ) : (
        <p className="mt-3 max-w-[38rem] text-[0.9375rem] leading-relaxed text-ink-muted">
          No roadmap topics completed yet. As you mark topics complete on{' '}
          <Link to="/dashboard/roadmap" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            your roadmap
          </Link>
          , they appear here to practise.
        </p>
      )}
      {lessons.length > 0 && (
        <p className="mt-4 text-[0.875rem] text-ink-muted">
          You’ve also completed {lessons.length} course lesson{lessons.length === 1 ? '' : 's'}.{' '}
          <Link to={practiceRoutes.create} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Pick lessons to practise
          </Link>
        </p>
      )}
    </section>
  )
}

/* ---------- Analytics ---------- */

function WeeklyChart({ weeks }: { weeks: PracticeStats['overTime'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const any = weeks.some((w) => w.answered > 0)
  const label = (w: PracticeStats['overTime'][number]) =>
    `Week of ${formatDate(`${w.week}T12:00:00Z`)}: ${w.answered ? `${w.accuracy}% across ${w.answered} marked answer${w.answered === 1 ? '' : 's'}` : 'no practice'}`
  return (
    <figure>
      <figcaption className="text-[0.8125rem] font-medium text-ink">Accuracy by week</figcaption>
      {any ? (
        <>
          <div className="relative mt-3">
            <div className="flex h-24 items-end gap-[2px] border-b border-line" aria-hidden>
              {weeks.map((w, i) => (
                <div key={w.week} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  {w.answered > 0 ? (
                    <div className={cn('w-full rounded-t-[4px] transition-colors', hover === i ? 'bg-ink' : 'bg-ink/70')} style={{ height: `${Math.max(4, w.accuracy ?? 0)}%` }} />
                  ) : (
                    <div className="h-px w-full bg-line" />
                  )}
                </div>
              ))}
            </div>
            {hover !== null && (
              <p className="pointer-events-none absolute -top-2 left-0 -translate-y-full rounded-md bg-ink px-2 py-1 text-[0.75rem] text-canvas shadow-soft">{label(weeks[hover]!)}</p>
            )}
          </div>
          <div className="mt-1 flex justify-between text-[0.6875rem] text-ink-muted" aria-hidden>
            <span>8 weeks ago</span>
            <span>This week</span>
          </div>
          <table className="sr-only">
            <caption>Accuracy by week</caption>
            <thead>
              <tr>
                <th>Week starting</th>
                <th>Marked answers</th>
                <th>Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week}>
                  <td>{w.week}</td>
                  <td>{w.answered}</td>
                  <td>{w.accuracy === null ? 'none' : `${w.accuracy}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Your weekly accuracy appears here once answers are marked.</p>
      )}
    </figure>
  )
}

function TopicList({ title, items, empty }: { title: string; items: PracticeStats['strongest']; empty: string }) {
  return (
    <div>
      <h3 className="text-[0.8125rem] font-medium text-ink">{title}</h3>
      {items.length ? (
        <ul className="mt-2 space-y-1.5">
          {items.map((t) => (
            <li key={t.topic} className="flex items-baseline justify-between gap-3 text-[0.875rem]">
              <span className="min-w-0 truncate text-ink">{t.topic}</span>
              <span className="shrink-0 text-ink-muted tabular-nums">
                {t.accuracy}% · {t.attempts}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-muted">{empty}</p>
      )}
    </div>
  )
}

function AnalyticsSection({ stats }: { stats: { status: string; data: PracticeStats | null; retry: () => void } }) {
  if (stats.status === 'loading' && !stats.data) return <Skeleton rows={4} label="Loading your practice statistics" />
  if (stats.status === 'error' || !stats.data) return <Retry text="Your statistics couldn’t load." onRetry={stats.retry} />
  const s = stats.data
  if (!s.answered)
    return (
      <div className="rounded-xl bg-sunken/70 px-5 py-6 ring-1 ring-line">
        <h2 className="text-[1rem] font-semibold text-ink">Your practice</h2>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-muted">
          No answers yet. Your accuracy, strongest topics, topics that need work and review schedule appear here, built only from answers you submit.
        </p>
      </div>
    )
  const row = (label: string, value: string) => (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-[0.875rem] text-ink-muted">{label}</dt>
      <dd className="text-[0.9375rem] font-medium text-ink tabular-nums">{value}</dd>
    </div>
  )
  return (
    <section aria-labelledby="stats-heading" className="space-y-7">
      <div>
        <h2 id="stats-heading" className="text-[1.125rem] font-semibold text-ink">
          Your practice
        </h2>
        <p className="mt-4">
          <span className="block text-[3rem] leading-none font-semibold tracking-[-0.035em] text-ink tabular-nums">{s.accuracy === null ? '—' : `${s.accuracy}%`}</span>
          <span className="mt-1.5 block text-[0.8125rem] text-ink-muted">
            accuracy over {s.graded} marked answer{s.graded === 1 ? '' : 's'}
          </span>
        </p>
        <dl className="mt-5 divide-y divide-line border-y border-line">
          {row('Sessions finished', String(s.sessions.completed))}
          {row('Questions answered', String(s.answered))}
          {row('Topics practised', String(s.topicsPractised))}
          {row('Due for review', String(s.dueForReview))}
        </dl>
      </div>

      <WeeklyChart weeks={s.overTime} />

      <div>
        <h3 className="text-[0.8125rem] font-medium text-ink">By difficulty</h3>
        <dl className="mt-2 space-y-2">
          {s.byDifficulty.map((d) => (
            <div key={d.difficulty} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-[0.8125rem]">
              <dt className="text-ink-muted">{difficultyLabels[d.difficulty]}</dt>
              <dd className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
                <span className="block h-full rounded-full bg-lavender" style={{ width: `${d.accuracy ?? 0}%` }} />
              </dd>
              <dd className="text-right text-ink tabular-nums">{d.answered ? `${d.accuracy}% · ${d.answered}` : '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      <TopicList title="Strongest topics" items={s.strongest} empty={`A topic shows here after at least ${s.thresholds.strongMinAttempts} answers with 80% or more. One right answer isn’t mastery.`} />
      <TopicList title="Needs more practice" items={s.needsWork} empty={`Topics under 60% after ${s.thresholds.weakMinAttempts} or more answers show here.`} />
    </section>
  )
}

/* ---------- History ---------- */

type Tab = 'sessions' | 'sets' | 'saved'

function HistorySection() {
  const [tab, setTab] = useState<Tab>('sessions')
  const [page, setPage] = useState(1)
  const sessions = useQuery(tab === 'sessions' ? `practice-history:${page}` : null, (signal) => practiceApi.sessions({ page }, signal))
  const sets = useQuery(tab !== 'sessions' ? `practice-sets:${tab}:${page}` : null, (signal) => practiceApi.sets({ saved: tab === 'saved', page }, signal))
  const active = tab === 'sessions' ? sessions : sets
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'sessions', label: 'Sessions' },
    { id: 'sets', label: 'All sets' },
    { id: 'saved', label: 'Saved' },
  ]

  return (
    <section aria-labelledby="history-heading" className="mt-16 border-t border-line pt-10">
      <SectionTitle id="history-heading" title="Your practice history" hint="Every session is kept as you finished it. Starting a set again never changes earlier results." />
      <div role="tablist" aria-label="History" className="mt-5 flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id)
              setPage(1)
            }}
            className={cn('-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors', tab === t.id ? 'border-ink text-ink' : 'border-transparent text-ink-muted hover:text-ink')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-2">
        {active.status === 'loading' && !active.data ? (
          <Skeleton rows={3} label="Loading history" />
        ) : active.status === 'error' ? (
          <Retry text="Your history couldn’t load." onRetry={active.retry} />
        ) : tab === 'sessions' ? (
          sessions.data?.items.length ? (
            <>
              <ul className="divide-y divide-line">
                {sessions.data.items.map((s) => (
                  <li key={s.id}>
                    <Link to={practiceRoutes.session(s.id)} className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 rounded-lg px-3 py-3.5 hover:bg-ink/[0.035] sm:grid-cols-[minmax(0,1fr)_9rem_6rem]">
                      <span className="min-w-0 truncate text-[0.9375rem] text-ink">{s.title}</span>
                      <span className="text-right text-[0.875rem] font-medium text-ink tabular-nums sm:order-3">
                        {s.status === 'in-progress' ? <span className="text-lavender-ink">{s.expired ? 'Time up' : 'In progress'}</span> : s.scorePercent === null ? '—' : `${s.scorePercent}%`}
                      </span>
                      <span className="col-span-2 text-[0.8125rem] text-ink-muted sm:order-2 sm:col-span-1">
                        {s.answered}/{s.total} · {formatDate(s.completedAt ?? s.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination className="mt-4" page={page} pageCount={Math.ceil(sessions.data.total / sessions.data.pageSize)} onChange={setPage} />
            </>
          ) : (
            <p className="py-6 text-[0.9375rem] text-ink-muted">No sessions yet. Start a set and it will be recorded here.</p>
          )
        ) : sets.data?.items.length ? (
          <>
            <ul className="divide-y divide-line">
              {sets.data.items.map((s) => (
                <li key={s.id}>
                  <Link to={practiceRoutes.set(s.id)} className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 rounded-lg px-3 py-3.5 hover:bg-ink/[0.035]">
                    <span className="flex min-w-0 items-center gap-2 text-[0.9375rem] text-ink">
                      {s.saved && <Bookmark aria-label="Saved" className="size-3.5 shrink-0 fill-current text-lavender-ink" />}
                      {s.origin === 'review' && <RotateCw aria-label="Review set" className="size-3.5 shrink-0 text-lavender-ink" />}
                      <span className="truncate">{s.title}</span>
                    </span>
                    <span className="text-[0.8125rem] text-ink-muted">{s.runs ? `${s.runs} run${s.runs === 1 ? '' : 's'}` : 'Not started'}</span>
                    <span className="col-span-2 text-[0.8125rem] text-ink-muted">
                      {s.exerciseCount} exercises · {difficultyLabels[s.settings.difficulty]} · {s.topics.slice(0, 3).map((t) => t.label).join(', ')}
                      {s.topics.length > 3 && ` +${s.topics.length - 3}`} · {formatDate(s.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination className="mt-4" page={page} pageCount={Math.ceil(sets.data.total / sets.data.pageSize)} onChange={setPage} />
          </>
        ) : (
          <p className="py-6 text-[0.9375rem] text-ink-muted">{tab === 'saved' ? 'No saved sets. Save a set from its page to keep it here.' : 'No practice sets yet.'}</p>
        )}
      </div>
    </section>
  )
}

/* ---------- The page ---------- */

export function PracticePage() {
  usePageTitle('Practice')
  const status = useQuery('practice-status', (signal) => practiceApi.status(signal))
  const stats = useQuery('practice-stats', (signal) => practiceApi.stats(signal))
  const sources = useQuery('practice-sources:', (signal) => practiceApi.sources(null, signal))
  const ai = status.data?.ai
  const noAI = status.status === 'ready' && !ai?.available
  const left = ai?.available ? ai.sets.remaining : null

  return (
    <PageShell>
      <header className="grid gap-8 border-b border-line pb-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-lavender-ink uppercase">Practice</p>
          <h1 className="mt-3 max-w-[18ch] text-[2.25rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-ink md:text-[3rem]">Practice what you’ve learned.</h1>
          <p className="mt-4 max-w-[34rem] text-[1.0625rem] leading-relaxed text-ink-muted">Build real skills through personalized exercises, written for your topics, your career and your level.</p>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <ButtonLink to={practiceRoutes.create} size="lg">
            <Sparkles aria-hidden />
            Create your own practice
          </ButtonLink>
          {left !== null && <p className="text-[0.8125rem] text-ink-muted">{left} new set{left === 1 ? '' : 's'} left today</p>}
        </div>
      </header>

      {noAI && (
        <FormAlert tone="info" className="mt-8" title="New AI practice sets aren’t available right now">
          This CAIRN server has no AI provider set up. Your saved sets, review sets and history still work.
        </FormAlert>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div className="min-w-0">
          <ContinueSection />
          <RecommendedSection hasPractice={Boolean(stats.data?.answered)} />
          <FromProgressSection sources={sources} />
          <section aria-labelledby="create-heading" className="rounded-xl px-5 py-6 ring-1 ring-line md:px-7">
            <h2 id="create-heading" className="text-[1.125rem] font-semibold text-ink">
              Create your own practice
            </h2>
            <p className="mt-1.5 max-w-[36rem] text-[0.9375rem] leading-relaxed text-ink-muted">
              Type any topics or concepts, add notes on what you find hard, and choose how many questions, how hard and what kind. Combine them with roadmap topics and course lessons.
            </p>
            <ButtonLink to={practiceRoutes.create} variant="secondary" className="mt-4">
              <Plus aria-hidden />
              Start a new set
            </ButtonLink>
          </section>
        </div>
        <aside className="min-w-0 lg:sticky lg:top-8 lg:self-start">
          <AnalyticsSection stats={stats} />
          {stats.data?.recent.length ? (
            <div className="mt-8">
              <h3 className="flex items-center gap-2 text-[0.8125rem] font-medium text-ink">
                <History aria-hidden className="size-3.5" />
                Recent sessions
              </h3>
              <ul className="mt-2 space-y-1.5">
                {stats.data.recent.slice(0, 4).map((r) => (
                  <li key={r.id}>
                    <Link to={practiceRoutes.session(r.id)} className="flex items-baseline justify-between gap-3 text-[0.875rem] hover:underline">
                      <span className="min-w-0 truncate text-ink">{r.title}</span>
                      <span className="shrink-0 text-ink-muted tabular-nums">{r.scorePercent === null ? '—' : `${r.scorePercent}%`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>

      <HistorySection />
    </PageShell>
  )
}
