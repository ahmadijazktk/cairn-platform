import { Check, Plus, Target } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatDayMonth, formatMinutes, formatWeekdayLong, formatWeekdayShort } from '@/lib/dates'
import type { LearningSummary } from './dashboardApi'

function GoalMeter({
  label,
  period,
  minutes,
  goal,
  onSetGoal,
}: {
  label: string
  period: 'daily' | 'weekly'
  minutes: number
  goal: number | null
  onSetGoal: () => void
}) {
  if (goal === null) {
    return (
      <div>
        <p className="text-sm text-ink-muted">{label}</p>
        <p className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight text-ink tabular-nums">{formatMinutes(minutes)}</p>
        <button type="button" onClick={onSetGoal} className="mt-3 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Set a {period} goal
        </button>
      </div>
    )
  }

  const ratio = Math.min(minutes / goal, 1)
  const met = minutes >= goal
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-ink-muted">{label}</p>
        {met && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
            <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
            Goal met
          </span>
        )}
      </div>
      <p className="mt-1 text-ink tabular-nums">
        <span className="text-[1.75rem] leading-tight font-semibold tracking-tight">{formatMinutes(minutes)}</span>
        <span className="ml-1.5 text-sm text-ink-muted">of {formatMinutes(goal)}</span>
      </p>
      <div
        role="progressbar"
        aria-label={`${label} goal`}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(minutes, goal)}
        aria-valuetext={`${formatMinutes(minutes)} of ${formatMinutes(goal)}`}
        className="mt-3 h-2 overflow-hidden rounded-full bg-sunken"
      >
        <div className={cn('h-full rounded-full transition-[width] duration-500', met ? 'bg-success' : 'bg-ink')} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  )
}

/** Seven bars for Monday to Sunday, with the daily goal as a dashed line. */
function WeekChart({ learning }: { learning: LearningSummary }) {
  const goal = learning.goals.dailyMinutes
  const max = Math.max(goal ?? 0, ...learning.week.map((day) => day.minutes), 30)

  return (
    <figure>
      <div aria-hidden className="relative h-32">
        {goal !== null && (
          <div className="absolute inset-x-0 border-t border-dashed border-lavender" style={{ bottom: `${(goal / max) * 100}%` }}>
            <span className="absolute -top-2.5 left-0 z-10 bg-surface pr-2 text-[0.6875rem] font-medium text-lavender-ink">
              Daily goal
            </span>
          </div>
        )}
        <div className="absolute inset-0 grid grid-cols-7 items-end gap-2 sm:gap-3">
          {learning.week.map((day) => {
            const isToday = day.date === learning.today
            const future = day.date > learning.today
            const height = day.minutes ? Math.max((day.minutes / max) * 100, 4) : 0
            return (
              <div key={day.date} className="flex h-full flex-col justify-end" title={`${formatWeekdayLong(day.date)}: ${formatMinutes(day.minutes)}`}>
                {day.minutes > 0 ? (
                  <div className={cn('mx-auto w-full max-w-[2.75rem] rounded-t-md', isToday ? 'bg-lavender' : 'bg-ink')} style={{ height: `${height}%` }} />
                ) : (
                  <div className={cn('mx-auto h-1 w-full max-w-[2.75rem] rounded-full', future ? 'bg-sunken' : 'bg-line-strong')} />
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div aria-hidden className="mt-2 grid grid-cols-7 gap-2 border-t border-line pt-2 sm:gap-3">
        {learning.week.map((day) => (
          <span key={day.date} className={cn('text-center text-xs', day.date === learning.today ? 'font-semibold text-ink' : 'text-ink-muted')}>
            {formatWeekdayShort(day.date)}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Minutes studied each day this week</caption>
        <tbody>
          {learning.week.map((day) => (
            <tr key={day.date}>
              <th scope="row">{formatWeekdayLong(day.date)}</th>
              <td>{formatMinutes(day.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

interface WeekPanelProps {
  learning: LearningSummary
  onLog: () => void
  onEditGoals: () => void
}

/** Daily and weekly goals with this week's logged study. */
export function WeekPanel({ learning, onLog, onEditGoals }: WeekPanelProps) {
  const first = learning.week[0].date
  const last = learning.week[6].date

  return (
    <section aria-labelledby="week-title" className="card p-6 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="week-title" className="text-h3 font-semibold text-ink">
            This week
          </h2>
          <p className="text-sm text-ink-muted">
            {formatDayMonth(first)} – {formatDayMonth(last)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={onEditGoals}>
            <Target aria-hidden />
            Goals
          </Button>
          <Button variant="secondary" size="sm" onClick={onLog}>
            <Plus aria-hidden />
            Log session
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 sm:gap-10">
        <GoalMeter label="Today" period="daily" minutes={learning.todayMinutes} goal={learning.goals.dailyMinutes} onSetGoal={onEditGoals} />
        <GoalMeter label="This week" period="weekly" minutes={learning.weekMinutes} goal={learning.goals.weeklyMinutes} onSetGoal={onEditGoals} />
      </div>

      <div className="mt-8">
        <WeekChart learning={learning} />
        {learning.weekMinutes === 0 && (
          <p className="mt-4 text-sm text-ink-muted">
            Nothing logged this week yet. After you study, log the session and it will show here.
          </p>
        )}
      </div>
    </section>
  )
}
