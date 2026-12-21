import { sweepImages } from '../community/images.js'
import { timingSafeEqual } from 'node:crypto'
import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { env } from '../../config/env.js'
import { AppError } from '../../lib/errors.js'
import { emailDeliveryEnabled } from '../../lib/mailer.js'
import { isValidTimeZone } from '../../lib/timezone.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { nextReminder } from '../learning/tracking.service.js'
import type { UserDocument } from '../users/user.model.js'
import { clearRead, listNotifications, markAllRead, removeNotification, setRead, unreadCount } from './notifications.service.js'
import { runDueReminders, sweepReminders } from './reminders.js'

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(500).catch(1),
  filter: z.enum(['all', 'unread']).catch('all'),
})

const readSchema = z.object({ read: z.boolean({ error: 'Say whether it is read.' }) }).strict()

const flag = z.boolean().optional()
const preferencesSchema = z
  .object({
    notifications: z
      .object({ community: flag, learning: flag, achievements: flag, reminders: flag, weeklySummary: flag, partners: flag, email: flag })
      .strict()
      .optional(),
    reminder: z
      .object({
        enabled: flag,
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time like 19:00.').optional(),
        days: z
          .array(z.number().int().min(0).max(6), { error: 'Choose the days.' })
          .max(7)
          .transform((days) => [...new Set(days)].sort())
          .optional(),
      })
      .strict()
      .refine((r) => !r.enabled || !r.days || r.days.length > 0, { path: ['days'], error: 'Choose at least one day, or turn reminders off.' })
      .optional(),
    timezone: z.string().refine(isValidTimeZone, 'Choose a valid time zone.').optional(),
  })
  .strict()

function serializePreferences(user: UserDocument) {
  const n = user.settings?.notifications
  const r = user.settings?.reminder
  return {
    notifications: {
      community: n?.community !== false,
      learning: n?.learning !== false,
      achievements: n?.achievements !== false,
      reminders: n?.reminders !== false,
      weeklySummary: n?.weeklySummary !== false,
      partners: n?.partners !== false,
      email: Boolean(n?.email),
    },
    reminder: { enabled: Boolean(r?.enabled), time: r?.time ?? '19:00', days: [...(r?.days ?? [0, 1, 2, 3, 4])] },
    timezone: user.settings?.timezone ?? null,
    /** Email only leaves the server when SMTP is configured. */
    emailAvailable: emailDeliveryEnabled,
    nextReminder: nextReminder(user),
  }
}

/** Every route acts on the signed-in learner's own notifications. */
export const notificationsRouter = Router()
notificationsRouter.use(requireAuth)

/**
 * The app polls this. It is also where due reminders are created, so they
 * appear without any background worker.
 */
notificationsRouter.get('/unread-count', async (req: Request, res: Response) => {
  const { user } = getAuth(req)
  await runDueReminders(user).catch((error: unknown) => console.error('[reminders]', error instanceof Error ? error.message : error))
  res.json({ unread: await unreadCount(user._id) })
})

notificationsRouter.get('/', async (req: Request, res: Response) => {
  const { page, filter } = listQuery.parse(req.query)
  res.json(await listNotifications(getAuth(req).user, page, filter === 'unread'))
})

notificationsRouter.post('/read-all', async (req: Request, res: Response) => {
  res.json(await markAllRead(getAuth(req).user))
})

notificationsRouter.delete('/read', async (req: Request, res: Response) => {
  res.json(await clearRead(getAuth(req).user))
})

notificationsRouter.get('/preferences', async (req: Request, res: Response) => {
  res.json(serializePreferences(getAuth(req).user))
})

notificationsRouter.put('/preferences', async (req: Request, res: Response) => {
  const { user } = getAuth(req)
  const input = parse(preferencesSchema, req.body)
  for (const [key, value] of Object.entries(input.notifications ?? {})) if (value !== undefined) user.set(`settings.notifications.${key}`, value)
  for (const [key, value] of Object.entries(input.reminder ?? {})) if (value !== undefined) user.set(`settings.reminder.${key}`, value)
  if (input.timezone) user.set('settings.timezone', input.timezone)
  if (user.settings?.reminder?.enabled && !user.settings.reminder.days?.length)
    throw new AppError(400, 'VALIDATION_ERROR', 'Check the highlighted fields.', { days: 'Choose at least one day, or turn reminders off.' })
  await user.save()
  res.json(serializePreferences(user))
})

notificationsRouter.patch('/:id', async (req: Request, res: Response) => {
  const { read } = parse(readSchema, req.body)
  res.json(await setRead(getAuth(req).user, String(req.params.id), read))
})

notificationsRouter.delete('/:id', async (req: Request, res: Response) => {
  res.json(await removeNotification(getAuth(req).user, String(req.params.id)))
})

/* ---------- Scheduled work ---------- */

function authorizedCron(req: Request) {
  if (!env.cronSecret) return false
  const given = Buffer.from(req.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${env.cronSecret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/**
 * Runs due reminders and weekly summaries for every learner. For a scheduler
 * (Vercel Cron, a system cron job): it needs CRON_SECRET, sent as
 * "Authorization: Bearer <secret>". Without CRON_SECRET it does not exist.
 */
export const jobsRouter = Router()
const runSweep = async (req: Request, res: Response) => {
  if (!authorizedCron(req)) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  res.json(await sweepReminders())
}
jobsRouter.get('/reminders', runSweep)
jobsRouter.post('/reminders', runSweep)

/** Deletes released community images and uploads abandoned for over a day. */
const runImageSweep = async (req: Request, res: Response) => {
  if (!authorizedCron(req)) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  res.json({ processed: await sweepImages({}, 200) })
}
jobsRouter.get('/community-images', runImageSweep)
jobsRouter.post('/community-images', runImageSweep)
