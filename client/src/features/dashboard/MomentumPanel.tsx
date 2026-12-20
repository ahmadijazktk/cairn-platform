import { ArrowRight, Flag } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { plural, streakMessage } from '@/features/progress/progressApi'
import { StreakFigure, TargetRow } from '@/features/progress/ProgressParts'
import type { AccountabilitySummary } from '@/features/progress/types'
import { formatRelativeDay } from '@/lib/dates'

const linkClass = 'text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

/**
 * Streak, this week's goal and what is coming up, on one line of the
 * dashboard. Everything here comes from completed learning; the progress page
 * has the detail.
 */
export function MomentumPanel({ data, onEditGoals }: { data: AccountabilitySummary; onEditGoals: () => void }) {
  const { streak, week, goals } = data
  const targets = goals.paused ? [] : week.goal.targets

  return (
    <section aria-labelledby="momentum-title" className="card overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-6 md:px-7">
        <h2 id="momentum-title" className="text-h3 font-semibold text-ink">
          Momentum
        </h2>
        <Link to={routes.progress} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          Progress
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
      <p className="px-6 pt-1 text-sm text-ink-muted md:px-7">{streakMessage(streak)}</p>

      <div className="mt-5 grid border-t border-line sm:grid-cols-[12rem_minmax(0,1fr)] sm:divide-x sm:divide-line">
        <div className="border-b border-line px-6 py-5 sm:border-b-0 md:px-7">
          <StreakFigure streak={streak} size="md" />
        </div>
        <div className="min-w-0 px-6 py-5 md:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Weekly goal</h3>
            <p className="text-[0.8125rem] text-ink-muted">
              {plural(week.activeDays, 'active day')} · {plural(week.activities, 'activity', 'activities')}
            </p>
          </div>
          {goals.paused ? (
            <p className="mt-3 text-sm text-ink-muted">
              Paused.{' '}
              <button type="button" onClick={onEditGoals} className={linkClass}>
                Resume goals
              </button>
            </p>
          ) : targets.length ? (
            <ul className="mt-3 space-y-3">
              {targets.slice(0, 3).map((t) => (
                <TargetRow key={t.id} target={t} />
              ))}
              {targets.length > 3 && (
                <li className="text-[0.8125rem] text-ink-muted">
                  and {targets.length - 3} more on <Link to={routes.progress} className={linkClass}>Progress</Link>
                </li>
              )}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              No weekly targets yet.{' '}
              <button type="button" onClick={onEditGoals} className={linkClass}>
                Set goals
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-line bg-sunken/40 px-6 py-3.5 text-[0.8125rem] text-ink-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-7">
        <span>
          {data.nextReminder ? (
            <>
              Next planned learning: <span className="text-ink">{formatRelativeDay(data.nextReminder.date, data.today)} at {data.nextReminder.time}</span>
            </>
          ) : (
            <Link to={routes.notificationSettings} className="hover:text-ink">
              Plan a learning time
            </Link>
          )}
        </span>
        {data.achievements[0] ? (
          <span className="inline-flex items-center gap-1.5">
            <Flag aria-hidden className="size-3.5 text-lavender-ink" strokeWidth={2} />
            Latest: <span className="text-ink">{data.achievements[0].title}</span>
          </span>
        ) : null}
        <Link to={routes.partners} className="hover:text-ink">
          {data.partners.incoming ? `${plural(data.partners.incoming, 'partner request')} waiting` : data.partners.active ? plural(data.partners.active, 'accountability partner') : 'Find an accountability partner'}
        </Link>
      </div>
    </section>
  )
}
