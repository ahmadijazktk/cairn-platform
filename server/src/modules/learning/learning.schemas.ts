import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { daysFromServerToday, parseIsoDate } from '../../lib/dates.js'
import { isValidTimeZone } from '../../lib/timezone.js'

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

const nullableCount = (max: number, label: string) =>
  z.union([
    z.null(),
    z
      .number({ error: `Enter a number of ${label}.` })
      .int(`Use a whole number of ${label}.`)
      .min(1, `Set at least 1 ${label.replace(/s$/, '')}, or switch this target off.`)
      .max(max, `Set at most ${max} ${label}.`),
  ])

/**
 * Goals are sent whole or in part: a field left out keeps its saved value,
 * and null switches that target off.
 */
export const goalsSchema = z
  .object({
    dailyMinutes: nullableMinutes(5, 600, 'daily goal').optional(),
    weeklyMinutes: nullableMinutes(15, 4200, 'weekly goal').optional(),
    daysPerWeek: z
      .union([z.null(), z.number({ error: 'Choose how many days a week.' }).int().min(1, 'Choose 1 to 7 days.').max(7, 'Choose 1 to 7 days.')])
      .optional(),
    weekly: z
      .object({
        topics: nullableCount(50, 'topics').optional(),
        lessons: nullableCount(50, 'lessons').optional(),
        quizzes: nullableCount(50, 'quizzes').optional(),
        milestones: nullableCount(20, 'milestones').optional(),
      })
      .strict()
      .optional(),
    paused: z.boolean({ error: 'Choose whether your goals are paused.' }).optional(),
  })
  .strict()

export const timezoneSchema = z
  .object({ timezone: z.string({ error: 'Choose a time zone.' }).refine(isValidTimeZone, 'Choose a valid time zone.') })
  .strict()

export const pageSchema = z.coerce.number().int().min(1).max(500).catch(1)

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
