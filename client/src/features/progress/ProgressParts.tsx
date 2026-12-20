import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatMinutes, formatWeekdayLong, formatWeekdayShort } from '@/lib/dates'
import { plural } from './progressApi'
import type { GoalTarget, Streak, WeekProgress } from './types'

export function StreakFigure({ streak, size = 'lg' }: { streak: Streak; size?: 'lg' | 'md' }) {
  return (
    <div>
      <p className="text-sm text-ink-muted">Current streak</p>
      <p className="mt-1 text-ink tabular-nums">
        <span className={cn('font-semibold tracking-tight', size === 'lg' ? 'text-[2.5rem] leading-none' : 'text-[1.75rem] leading-tight')}>{streak.current}</span>
        <span className="ml-1.5 text-sm text-ink-muted">{streak.current === 1 ? 'day' : 'days'}</span>
      </p>
      <p className="mt-2 text-[0.8125rem] text-ink-muted">Longest: {plural(streak.longest, 'day')}</p>
    </div>
  )
}

/** Monday to Sunday: a filled mark for each day with completed learning. */
export function WeekStrip({ week, today }: { week: WeekProgress; today: string }) {
  return (
    <ol className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-label="Learning days this week">
      {week.days.map((day) => {
        const active = day.activities > 0
        const isToday = day.date === today
        const future = day.date > today
        const label = `${formatWeekdayLong(day.date)}: ${active ? `${plural(day.activities, 'activity', 'activities')}${day.minutes ? `, ${formatMinutes(day.minutes)}` : ''}` : future ? 'still ahead' : 'no learning recorded'}`
        return (
          <li key={day.date} className="flex flex-col items-center gap-1.5" title={label}>
            <span className="sr-only">{label}</span>
            <span
              aria-hidden
              className={cn(
                'flex h-9 w-full max-w-[3rem] items-center justify-center rounded-lg text-xs font-medium tabular-nums',
                active ? (isToday ? 'bg-lavender text-[#142641]' : 'bg-ink text-canvas') : future ? 'border border-dashed border-line' : 'bg-sunken text-ink-muted',
                isToday && !active && 'ring-2 ring-lavender ring-offset-2 ring-offset-surface',
              )}
            >
              {active ? day.activities : ''}
            </span>
            <span aria-hidden className={cn('text-[0.6875rem]', isToday ? 'font-semibold text-ink' : 'text-ink-muted')}>
              {formatWeekdayShort(day.date)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

const targetValue = (t: GoalTarget, n: number) => (t.id === 'minutes' ? formatMinutes(n) : String(n))

export function TargetRow({ target }: { target: GoalTarget }) {
  const ratio = Math.min(target.current / target.target, 1)
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink">{target.label}</span>
        <span className="inline-flex items-center gap-1.5 text-ink-muted tabular-nums">
          {target.met && <Check aria-hidden className="size-3.5 text-success" strokeWidth={2.5} />}
          <span className={cn(target.met && 'text-success')}>{targetValue(target, target.current)}</span>
          <span>of {targetValue(target, target.target)}</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={target.label}
        aria-valuemin={0}
        aria-valuemax={target.target}
        aria-valuenow={Math.min(target.current, target.target)}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken"
      >
        <div className={cn('h-full rounded-full transition-[width] duration-500', target.met ? 'bg-success' : 'bg-ink')} style={{ width: `${ratio * 100}%` }} />
      </div>
    </li>
  )
}

/** Today's goal: logged time against a daily time goal, or simply whether anything was completed. */
export function TodayGoal({ today, paused }: { today: WeekProgress['today']; paused: boolean }) {
  if (today.target && !paused) {
    return (
      <ul>
        <TargetRow target={{ id: 'minutes', label: 'Today’s study time', current: today.minutes, target: today.target, met: today.met }} />
      </ul>
    )
  }
  return (
    <p className="flex items-center gap-2 text-sm text-ink">
      {today.met ? <Check aria-hidden className="size-4 text-success" strokeWidth={2.5} /> : <span aria-hidden className="size-2 rounded-full bg-line-strong" />}
      {today.met ? `Learned today: ${plural(today.activities, 'activity', 'activities')}` : 'Nothing completed yet today'}
      {today.minutes > 0 && <span className="text-ink-muted">· {formatMinutes(today.minutes)} logged</span>}
    </p>
  )
}
