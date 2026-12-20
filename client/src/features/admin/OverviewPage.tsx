import { Link } from 'react-router'
import { useState } from 'react'
import { Spinner } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { formatDayMonth } from '@/lib/dates'
import { adminApi, type Range } from './adminApi'
import { adminRoutes } from './access'
import { AdminPage, RangePicker, StatTile, TableWrap } from './AdminParts'
import { defaultRange, formatNumber } from './adminFormat'
import type { PlatformStats, StatusCounts } from './types'

function RegistrationsChart({ data }: { data: PlatformStats['users']['registrations'] }) {
  const max = Math.max(1, ...data.buckets.map((b) => b.count))
  const total = data.buckets.reduce((n, b) => n + b.count, 0)
  const label = (b: { start: string; label: string }) => (data.interval === 'week' ? `Week of ${formatDayMonth(b.start)}` : formatDayMonth(b.start))
  return (
    <figure className="card px-5 py-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">New accounts per {data.interval}</span>
        <span className="text-sm text-ink-muted">{formatNumber(total)} in this period</span>
      </figcaption>
      {total === 0 ? (
        <p className="mt-6 text-sm text-ink-muted">No accounts were created in this period.</p>
      ) : (
        <>
          <div aria-hidden className="mt-6 flex h-36 items-end gap-[2px]">
            {data.buckets.map((b) => (
              <div key={b.label} title={`${label(b)}: ${b.count}`} className="group relative flex h-full min-w-0 flex-1 items-end">
                <div className="w-full rounded-t-[3px] bg-lavender transition-colors group-hover:bg-[#142641] dark:group-hover:bg-canvas" style={{ height: `${b.count ? Math.max(4, (b.count / max) * 100) : 0}%` }} />
              </div>
            ))}
          </div>
          <div aria-hidden className="mt-2 flex justify-between text-xs text-ink-muted">
            <span>{label(data.buckets[0]!)}</span>
            <span>{label(data.buckets.at(-1)!)}</span>
          </div>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-ink-muted hover:text-ink">Show as a table</summary>
            <table className="mt-2 w-full text-left">
              <thead>
                <tr className="text-ink-muted">
                  <th className="py-1 font-medium">{data.interval === 'week' ? 'Week' : 'Day'}</th>
                  <th className="py-1 text-right font-medium">New accounts</th>
                </tr>
              </thead>
              <tbody>
                {data.buckets.filter((b) => b.count > 0).map((b) => (
                  <tr key={b.label} className="border-t border-line">
                    <td className="py-1">{label(b)}</td>
                    <td className="py-1 text-right tabular-nums">{b.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  )
}

const statusCell = (c: StatusCounts) => (
  <>
    <td className="tabular-nums">{formatNumber(c.published)}</td>
    <td className="tabular-nums">{formatNumber(c.draft)}</td>
    <td className="tabular-nums">{formatNumber(c.archived)}</td>
  </>
)

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Platform statistics for admins. Every figure is counted by the API for the chosen dates. */
export function OverviewPage() {
  usePageTitle('Admin overview')
  const [range, setRange] = useState<Range>(defaultRange)
  const stats = useQuery(`stats:${range.from}:${range.to}`, (signal) => adminApi.stats(range, signal))
  const s = stats.data

  return (
    <AdminPage
      title="Overview"
      description="Live counts from the database. Totals marked “now” ignore the date range; everything else counts what happened between the two dates (UTC days)."
    >
      <RangePicker value={range} onChange={setRange} />
      {stats.status === 'error' ? (
        <LoadError className="mt-6" title="Statistics didn’t load" message={stats.error.message} onRetry={stats.retry} />
      ) : !s ? (
        <p role="status" className="mt-8 flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Counting…
        </p>
      ) : (
        <div aria-busy={stats.status === 'loading'} className={stats.status === 'loading' ? 'opacity-60 transition-opacity' : undefined}>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Members (now)" value={formatNumber(s.users.total)} detail={`${s.users.byRole.admin} admin · ${s.users.byRole.moderator} moderator · ${formatNumber(s.users.suspended)} suspended`} />
            <StatTile label="New members" value={formatNumber(s.users.newInRange)} />
            <StatTile label="Active members" value={formatNumber(s.users.active)} detail={`${formatNumber(s.users.activeLearners)} recorded learning activity`} />
            <StatTile label="Open reports (now)" value={<Link to={adminRoutes.moderation} className="hover:underline">{formatNumber(s.community.openReports)}</Link>} detail={`${formatNumber(s.community.hiddenPosts)} posts hidden`} />
          </div>
          <p className="mt-3 text-[0.8125rem] leading-relaxed text-ink-muted">
            Active members: accounts that recorded learning, posted or replied in the community, signed in, or used an open session during the period. Only each account’s latest sign-in is
            stored, so for past periods this can undercount people who only signed in.
          </p>

          <div className="mt-8">
            <RegistrationsChart data={s.users.registrations} />
          </div>

          <Section title="Learning activity">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile label="Roadmap topics completed" value={formatNumber(s.learning.topics)} />
              <StatTile label="Lessons completed" value={formatNumber(s.learning.lessons)} />
              <StatTile label="Quizzes submitted" value={formatNumber(s.learning.quizzes)} />
              <StatTile label="Project tasks done" value={formatNumber(s.learning.projectTasks)} detail={`${formatNumber(s.learning.milestones)} milestones · ${formatNumber(s.learning.projectsCompleted)} projects finished`} />
              <StatTile label="Study sessions logged" value={formatNumber(s.learning.studySessions)} detail={`${formatNumber(s.learning.studyMinutes)} minutes`} />
              <StatTile label="Course enrollments" value={formatNumber(s.learning.enrollments)} detail={`${formatNumber(s.learning.coursesCompleted)} courses completed`} />
              <StatTile label="Project submissions" value={formatNumber(s.learning.submissions)} />
              <StatTile label="Community" value={`${formatNumber(s.community.posts)} posts`} detail={`${formatNumber(s.community.comments)} replies · ${formatNumber(s.community.reportsInRange)} reports`} />
            </div>
          </Section>

          <Section title="Content (now)">
            <TableWrap label="Content by publication status">
              <thead>
                <tr>
                  <th scope="col">Content</th>
                  <th scope="col">Published</th>
                  <th scope="col">Draft</th>
                  <th scope="col">Archived</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="font-medium! text-ink!">
                    <Link to={adminRoutes.contentTab('careers')} className="hover:underline">Career paths</Link>
                  </th>
                  <td className="tabular-nums">{s.content.careers.published}</td>
                  <td className="tabular-nums">{s.content.careers.draft}</td>
                  <td className="text-ink-muted">—</td>
                </tr>
                {(['resources', 'courses', 'quizzes', 'projects'] as const).map((kind) => (
                  <tr key={kind}>
                    <th scope="row" className="font-medium! text-ink! capitalize">
                      <Link to={adminRoutes.contentTab(kind)} className="hover:underline">{kind}</Link>
                    </th>
                    {statusCell(s.content[kind])}
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <p className="mt-3 text-sm text-ink-muted">
              Roadmaps hold {formatNumber(s.content.roadmaps.stages)} stages and {formatNumber(s.content.roadmaps.topics)} topics across all careers.
            </p>
          </Section>

          <Section title="AI and notifications">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile label="AI requests" value={formatNumber(s.ai.requests)} detail={`${formatNumber(s.ai.failed)} failed · ${formatNumber(s.ai.users)} members`} />
              <StatTile
                label="AI tokens"
                value={s.ai.totalTokens === null ? '—' : formatNumber(s.ai.totalTokens)}
                detail={s.ai.totalTokens === null ? 'No request reported token counts.' : `Reported by ${formatNumber(s.ai.requestsWithTokenCounts)} of ${formatNumber(s.ai.requests)} requests`}
              />
              <StatTile
                label="Estimated AI cost"
                value={s.ai.estimatedCostUsd === null ? '—' : `$${s.ai.estimatedCostUsd.toFixed(2)}`}
                detail={s.ai.estimatedCostUsd === null ? 'Needs token counts and configured prices.' : 'From configured prices, not a provider invoice.'}
              />
              <StatTile label="Notifications sent" value={formatNumber(s.notifications.created)} detail={`${formatNumber(s.notifications.read)} read · ${formatNumber(s.notifications.emailed)} emailed`} />
            </div>
            <p className="mt-3 text-sm">
              <Link to={adminRoutes.ai} className="font-medium text-ink underline underline-offset-2">
                AI provider status and usage by feature
              </Link>
            </p>
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
