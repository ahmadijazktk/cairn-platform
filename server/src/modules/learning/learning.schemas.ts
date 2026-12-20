import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { daysFromServerToday, parseIsoDate } from '../../lib/dates.js'

/** How far back a session may be logged. */
export const BACKFILL_DAYS = 60

const isoDate = z
  .string({ error: 'Choose a date.' })
  .refine((value) => parseIsoDate(value) !== null, 'Choose a valid date.')

/** Days between the server's date and a valid date string; null for an invalid one. */
function offsetOf(value: string) {
  const date = parseIsoDate(value)
  return date ? daysFromServerToday(date) : null
}

/** The browser's local date. Time zones put it at most a day either side of the server's. */
export const todaySchema = isoDate.refine((value) => {
  const offset = offsetOf(value)
  return offset === null || (offset >= -1 && offset <= 1)
}, 'The date sent does not match today.')

const nullableMinutes = (min: number, max: number, label: string) =>
  z.union([
    z.null(),
    z
      .number({ error: `Enter the ${label} in minutes.` })
      .int(`Use whole minutes for the ${label}.`)
      .min(min, `Set the ${label} to at least ${min} minutes.`)
      .max(max, `Set the ${label} to at most ${max / 60} hours.`),
  ])

export const goalsSchema = z
  .object({
    dailyMinutes: nullableMinutes(5, 600, 'daily goal'),
    weeklyMinutes: nullableMinutes(15, 4200, 'weekly goal'),
  })
  .strict()
  .refine((goals) => !goals.dailyMinutes || !goals.weeklyMinutes || goals.weeklyMinutes >= goals.dailyMinutes, {
    path: ['weeklyMinutes'],
    error: 'The weekly goal should be at least as long as the daily goal.',
  })

export const createSessionSchema = z
  .object({
    date: isoDate.refine((value) => {
      const offset = offsetOf(value)
      return offset === null || (offset <= 1 && offset >= -BACKFILL_DAYS)
    }, `Choose a day within the last ${BACKFILL_DAYS} days, and not in the future.`),
    minutes: z
      .number({ error: 'Enter how long you studied.' })
      .int('Use whole minutes.')
      .min(5, 'Log at least 5 minutes.')
      .max(720, 'Log at most 12 hours in one session.'),
    topic: z
      .string({ error: 'Say what you worked on.' })
      .trim()
      .min(2, 'Say what you worked on.')
      .max(80, 'Keep it to 80 characters.'),
  })
  .strict()

export const sessionIdSchema = z.string().refine(isValidObjectId, 'Session not found.')
