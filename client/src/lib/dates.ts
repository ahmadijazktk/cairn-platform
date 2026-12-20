/**
 * Local calendar dates as "YYYY-MM-DD". The API counts learning per day in the
 * learner's own time zone, so these are always built from local time.
 */

const pad = (n: number) => String(n).padStart(2, '0')

export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const localToday = () => toIsoDate(new Date())

/** A "YYYY-MM-DD" string as a local Date at midnight. */
export function fromIsoDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, days: number) {
  const date = fromIsoDate(iso)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

const longFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const shortFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const weekdayShort = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const weekdayLong = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })

export const formatLongDate = (iso: string) => longFormat.format(fromIsoDate(iso))
export const formatDayMonth = (iso: string) => dayMonth.format(fromIsoDate(iso))
export const formatWeekdayShort = (iso: string) => weekdayShort.format(fromIsoDate(iso))
export const formatWeekdayLong = (iso: string) => weekdayLong.format(fromIsoDate(iso))

/** "Today", "Yesterday" or e.g. "Mon 14 Dec". */
export function formatRelativeDay(iso: string, today: string) {
  if (iso === today) return 'Today'
  if (iso === addDays(today, -1)) return 'Yesterday'
  return shortFormat.format(fromIsoDate(iso))
}

/** 45 → "45 min", 95 → "1 h 35 min", 120 → "2 h". */
export function formatMinutes(total: number) {
  if (total < 60) return `${total} min`
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`
}

export function greeting(now = new Date()) {
  const hour = now.getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 18) return 'Good afternoon'
  return 'Good evening'
}
