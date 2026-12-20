import { addDays, parseIsoDate, toIsoDate } from '../../lib/dates.js'

export const STREAK_THRESHOLDS = [3, 7, 30] as const

const nextDay = (iso: string) => toIsoDate(addDays(parseIsoDate(iso) as Date, 1))

/**
 * Streaks from the set of local days with qualifying learning.
 *
 * Rules:
 * - A day counts once, however much was done on it.
 * - The current streak is the run of consecutive days ending today, or ending
 *   yesterday (today is not over yet, so a streak is not broken until a whole
 *   day passes with nothing).
 * - Missing a full day ends the run; the next learning day starts a new one.
 * - Days after `today` (possible around time zone changes) are ignored.
 *
 * Also returns the day each threshold length was first reached, so streak
 * achievements are dated when they were earned.
 */
export function computeStreak(days: Iterable<string>, today: string) {
  const sorted = [...new Set(days)].filter((d) => d <= today).sort()
  let longest = 0
  let run = 0
  let previous: string | null = null
  const reached = new Map<number, string>()

  for (const day of sorted) {
    run = previous && nextDay(previous) === day ? run + 1 : 1
    previous = day
    longest = Math.max(longest, run)
    for (const threshold of STREAK_THRESHOLDS) if (run >= threshold && !reached.has(threshold)) reached.set(threshold, day)
  }

  const last = sorted.at(-1) ?? null
  const yesterday = toIsoDate(addDays(parseIsoDate(today) as Date, -1))
  const current = last === today || last === yesterday ? run : 0

  return { current, longest, lastActiveDate: last, activeToday: last === today, reached }
}
