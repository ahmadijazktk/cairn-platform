import { addDays, parseIsoDate, toIsoDate } from '../../lib/dates.js'
import { clockToMinutes } from '../../lib/timezone.js'
import { calendarOf, serializeGoals, weekProgress } from '../learning/tracking.service.js'
import { LearningStatsModel } from '../learning/tracking.models.js'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { notify, wants } from './notifications.service.js'

/** "Approaching": the reminder appears this long before the planned time… */
export const REMINDER_LEAD_MINUTES = 15
/** …and is skipped if nobody saw it within this long after it (a 23:00 reminder for 19:00 is noise). */
export const REMINDER_WINDOW_MINUTES = 180
/** The daily-goal nudge comes in the evening, at least two hours after the planned time. */
const NUDGE_EARLIEST = 20 * 60
const NUDGE_LATEST = 22 * 60
/** Like the reminder, a nudge nobody saw in time is skipped rather than sent near midnight. */
const NUDGE_WINDOW_MINUTES = 120

const fmtMinutes = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`)

/**
 * Claims a once-per-day (or once-per-week) slot on the learner's stats, so a
 * reminder is handled once even when the poll and the scheduled sweep race.
 */
async function claim(userId: UserDocument['_id'], field: 'plannedReminderDate' | 'goalNudgeDate' | 'summaryWeek', value: string) {
  await LearningStatsModel.updateOne({ user: userId }, { $setOnInsert: { user: userId } }, { upsert: true }).catch((error: { code?: number }) => {
    if (error.code !== 11000) throw error
  })
  const result = await LearningStatsModel.updateOne({ user: userId, [field]: { $ne: value } }, { $set: { [field]: value } })
  return result.modifiedCount === 1
}

/**
 * Creates any reminder or summary that is due for this learner right now, in
 * their time zone. Called when their app checks for notifications and by the
 * scheduled sweep. Rules:
 * - Reminders only on the days the learner chose, and only if reminders are
 *   on in both the reminder settings and notification preferences.
 * - Nothing when goals are paused, and nothing once today's goal is met.
 * - At most one planned-time reminder and one goal nudge per day.
 * - The weekly summary of last week, once, if there was anything to sum up.
 */
export async function runDueReminders(user: UserDocument, now = new Date()) {
  if (user.status !== 'active') return []
  const created: string[] = []
  const cal = calendarOf(user, now)
  const goals = serializeGoals(user)
  const reminder = user.settings?.reminder
  const stats = await LearningStatsModel.findOne({ user: user._id }, { plannedReminderDate: 1, goalNudgeDate: 1, summaryWeek: 1 }).lean()

  const remindersOn = Boolean(reminder?.enabled) && wants(user.settings, 'reminders') && !goals.paused && (reminder?.days ?? []).includes(cal.weekday)
  let todayProgress: Awaited<ReturnType<typeof weekProgress>> | null = null
  const progress = async () => (todayProgress ??= await weekProgress(user._id, goals, cal.weekStart, cal.today))

  if (remindersOn && reminder) {
    const planned = clockToMinutes(reminder.time)
    if (stats?.plannedReminderDate !== cal.today && cal.minutes >= planned - REMINDER_LEAD_MINUTES) {
      const tooLate = cal.minutes > planned + REMINDER_WINDOW_MINUTES
      const done = !tooLate && (await progress()).today.met
      if ((await claim(user._id, 'plannedReminderDate', cal.today)) && !tooLate && !done) {
        const n = await notify({
          recipient: user._id,
          category: 'reminders',
          type: 'reminder.planned',
          title: cal.minutes < planned ? `Learning time at ${reminder.time}` : 'It’s your planned learning time',
          message: goals.dailyMinutes ? `You planned to learn at ${reminder.time}. Today’s goal is ${fmtMinutes(goals.dailyMinutes)}.` : `You planned to learn at ${reminder.time}. Even a short session keeps you moving.`,
          link: '/dashboard/progress',
          key: `reminder:${cal.today}`,
        })
        if (n) created.push('reminder.planned')
      }
    }

    // The nudge only applies to a daily time goal that is not yet met.
    const nudgeAt = Math.min(Math.max(NUDGE_EARLIEST, planned + 120), NUDGE_LATEST)
    if (goals.dailyMinutes && cal.minutes >= nudgeAt && stats?.goalNudgeDate !== cal.today) {
      const tooLate = cal.minutes > nudgeAt + NUDGE_WINDOW_MINUTES
      const today = (await progress()).today
      if ((await claim(user._id, 'goalNudgeDate', cal.today)) && !tooLate && !today.met) {
        const left = goals.dailyMinutes - today.minutes
        const n = await notify({
          recipient: user._id,
          category: 'reminders',
          type: 'reminder.goal',
          title: 'Today’s goal is still open',
          message: today.minutes > 0 ? `${fmtMinutes(today.minutes)} logged so far, ${fmtMinutes(left)} to go. A short session still counts.` : `Nothing logged yet today. ${fmtMinutes(goals.dailyMinutes)} is your goal, and a short session still counts.`,
          link: '/dashboard/progress',
          key: `nudge:${cal.today}`,
        })
        if (n) created.push('reminder.goal')
      }
    }
  }

  // Last week's summary, available from Monday.
  const lastWeek = toIsoDate(addDays(parseIsoDate(cal.weekStart) as Date, -7))
  const joinedBeforeEnd = toIsoDate(user.createdAt) <= toIsoDate(addDays(parseIsoDate(lastWeek) as Date, 6))
  if (wants(user.settings, 'weeklySummary') && joinedBeforeEnd && stats?.summaryWeek !== lastWeek) {
    const week = await weekProgress(user._id, goals, lastWeek, toIsoDate(addDays(parseIsoDate(lastWeek) as Date, 6)))
    if ((await claim(user._id, 'summaryWeek', lastWeek)) && (week.activities > 0 || week.goal.targets.length > 0)) {
      const parts = [`${week.activeDays} active ${week.activeDays === 1 ? 'day' : 'days'}`, `${week.activities} ${week.activities === 1 ? 'activity' : 'activities'} completed`]
      if (week.minutes) parts.push(`${fmtMinutes(week.minutes)} studied`)
      const goalLine = week.goal.targets.length ? (week.goal.met ? ' You met your weekly goal.' : ` ${week.goal.targets.filter((t) => t.met).length} of ${week.goal.targets.length} weekly targets met.`) : ''
      const n = await notify({
        recipient: user._id,
        category: 'weeklySummary',
        type: 'summary.weekly',
        title: 'Your week in review',
        message: `Last week: ${parts.join(', ')}.${goalLine}`,
        link: '/dashboard/progress',
        key: `summary:${lastWeek}`,
      })
      if (n) created.push('summary.weekly')
    }
  }
  return created
}

/**
 * The scheduled sweep: runs due reminders for every active learner, in pages.
 * Learners without reminders still get their weekly summary.
 */
export async function sweepReminders(now = new Date()) {
  let created = 0
  let visited = 0
  let lastId: unknown = null
  for (;;) {
    const users = await UserModel.find({ status: 'active', ...(lastId ? { _id: { $gt: lastId } } : {}) }).sort({ _id: 1 }).limit(200)
    if (!users.length) break
    for (const user of users) {
      visited++
      try {
        created += (await runDueReminders(user, now)).length
      } catch (error) {
        console.error('[reminders] failed for one learner:', error instanceof Error ? error.message : error)
      }
    }
    lastId = users.at(-1)!._id
  }
  return { visited, created }
}
