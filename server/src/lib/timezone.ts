/**
 * Calendar days and clock times in a learner's own time zone (an IANA name
 * such as "Asia/Karachi"). Streaks, goals and reminders all count days the way
 * the learner lives them, not in UTC.
 */

export const DEFAULT_TIME_ZONE = 'UTC'

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return false
  try {
    formatterFor(value)
    return true
  } catch {
    return false
  }
}

/** A stored zone that is no longer known (or never set) falls back to UTC rather than failing. */
export const safeZone = (value: string | null | undefined) => (isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE)

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * The local calendar date ("YYYY-MM-DD"), minutes since local midnight and
 * weekday (0 = Monday … 6 = Sunday) of an instant in a time zone.
 */
export function localParts(instant: Date, timeZone: string) {
  const parts: Record<string, string> = {}
  for (const part of formatterFor(safeZone(timeZone)).formatToParts(instant)) parts[part.type] = part.value
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    weekday: WEEKDAYS.indexOf(parts.weekday),
  }
}

export const localDate = (instant: Date, timeZone: string) => localParts(instant, timeZone).date

/** "19:30" → 1170. */
export const clockToMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}
