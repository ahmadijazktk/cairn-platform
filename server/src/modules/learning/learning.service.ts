import type { z } from 'zod'
import { AppError } from '../../lib/errors.js'
import { addDays, parseIsoDate, startOfWeek, toIsoDate } from '../../lib/dates.js'
import type { UserDocument } from '../users/user.model.js'
import type { createSessionSchema, goalsSchema } from './learning.schemas.js'
import { StudySessionModel } from './studySession.model.js'

const HOUR_MILESTONES = [1, 5, 10, 25, 50, 100, 250, 500]
const RECENT_LIMIT = 6

export function serializeGoals(user: UserDocument) {
  return {
    dailyMinutes: user.learningGoals?.dailyMinutes ?? null,
    weeklyMinutes: user.learningGoals?.weeklyMinutes ?? null,
  }
}

export async function updateGoals(user: UserDocument, goals: z.infer<typeof goalsSchema>) {
  user.set('learningGoals', goals)
  await user.save()
  return serializeGoals(user)
}

function serializeSession(session: { _id: unknown; date: string; minutes: number; topic: string; careerPath?: string | null; createdAt?: Date }) {
  return {
    id: String(session._id),
    date: session.date,
    minutes: session.minutes,
    topic: session.topic,
    careerPath: session.careerPath ?? null,
    createdAt: session.createdAt ?? null,
  }
}

export async function logSession(user: UserDocument, input: z.infer<typeof createSessionSchema>) {
  const session = await StudySessionModel.create({
    user: user._id,
    ...input,
    careerPath: user.profile.careerPath ?? null,
  })
  return serializeSession(session.toObject())
}

export async function deleteSession(user: UserDocument, sessionId: string) {
  // Matching on the owner too means one user can never delete another's session.
  const result = await StudySessionModel.deleteOne({ _id: sessionId, user: user._id })
  if (result.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'That session was not found.')
}

/**
 * Everything the dashboard shows about learning, computed from the user's own
 * logged sessions. `today` is the learner's local date.
 */
export async function learningSummary(user: UserDocument, todayIso: string) {
  const today = parseIsoDate(todayIso) as Date
  const weekStart = startOfWeek(today)
  const weekDays = Array.from({ length: 7 }, (_, i) => toIsoDate(addDays(weekStart, i)))

  const [history, recent] = await Promise.all([
    StudySessionModel.find({ user: user._id }).select('date minutes -_id').sort({ date: 1, createdAt: 1 }).lean(),
    StudySessionModel.find({ user: user._id }).sort({ date: -1, createdAt: -1 }).limit(RECENT_LIMIT).lean(),
  ])

  const minutesByDay = new Map<string, number>()
  for (const { date, minutes } of history) minutesByDay.set(date, (minutesByDay.get(date) ?? 0) + minutes)

  const week = weekDays.map((date) => ({ date, minutes: minutesByDay.get(date) ?? 0 }))
  const totalMinutes = history.reduce((sum, s) => sum + s.minutes, 0)

  // Milestones are only ever things that actually happened, dated when they happened.
  const milestones: Array<{ id: string; label: string; date: string }> = [
    { id: 'joined', label: 'Joined CAIRN', date: toIsoDate(user.createdAt) },
  ]
  if (history.length) milestones.push({ id: 'first-session', label: 'Logged your first study session', date: history[0].date })
  let running = 0
  let nextMilestone = 0
  for (const { date, minutes } of history) {
    running += minutes
    while (nextMilestone < HOUR_MILESTONES.length && running >= HOUR_MILESTONES[nextMilestone] * 60) {
      const hours = HOUR_MILESTONES[nextMilestone]
      milestones.push({ id: `hours-${hours}`, label: `Reached ${hours} ${hours === 1 ? 'hour' : 'hours'} of study`, date })
      nextMilestone++
    }
  }

  return {
    today: todayIso,
    goals: serializeGoals(user),
    todayMinutes: minutesByDay.get(todayIso) ?? 0,
    week,
    weekMinutes: week.reduce((sum, day) => sum + day.minutes, 0),
    totals: { minutes: totalMinutes, sessions: history.length, activeDays: minutesByDay.size },
    recentSessions: recent.map(serializeSession),
    milestones: milestones.reverse().slice(0, 4),
  }
}
