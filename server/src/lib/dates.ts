/**
 * Calendar dates as "YYYY-MM-DD" strings. Learning is counted per day in the
 * learner's own time zone, so the browser sends its local date and the server
 * does date arithmetic in UTC on those plain calendar days.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 24 * 60 * 60 * 1000

export function parseIsoDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) || toIsoDate(date) !== value ? null : date
}

export const toIsoDate = (date: Date) => date.toISOString().slice(0, 10)

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS)

/** The Monday on or before the given day. */
export function startOfWeek(date: Date) {
  return addDays(date, -((date.getUTCDay() + 6) % 7))
}

export function serverToday() {
  return parseIsoDate(new Date().toISOString().slice(0, 10)) as Date
}

/** Whole days between the server's UTC date and the given date (positive = future). */
export const daysFromServerToday = (date: Date) => Math.round((date.getTime() - serverToday().getTime()) / DAY_MS)
