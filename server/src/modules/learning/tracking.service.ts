import type { Types } from 'mongoose'
import { addDays, parseIsoDate, startOfWeek, toIsoDate } from '../../lib/dates.js'
import { clockToMinutes, localParts, safeZone } from '../../lib/timezone.js'
import { notify } from '../notifications/notifications.service.js'
import type { UserDocument } from '../users/user.model.js'
import { achievementByKey, achievementCatalog, type AchievementFacts } from './achievements.js'
import { syncActivities } from './activity.sync.js'
import { computeStreak } from './streaks.js'
import {
  type ActivityKind,
  LearningActivityModel,
  type LearningActivityRecord,
  learningKinds,
  LearningStatsModel,
  UserAchievementModel,
} from './tracking.models.js'

/* ---------- Goals ---------- */

type GoalSource = Pick<UserDocument, 'learningGoals'>

export function serializeGoals(user: GoalSource) {
  const g = user.learningGoals
  return {
    dailyMinutes: g?.dailyMinutes ?? null,
    weeklyMinutes: g?.weeklyMinutes ?? null,
    daysPerWeek: g?.daysPerWeek ?? null,
    weekly: {
      topics: g?.weekly?.topics ?? null,
      lessons: g?.weekly?.lessons ?? null,
      quizzes: g?.weekly?.quizzes ?? null,
      milestones: g?.weekly?.milestones ?? null,
    },
    paused: Boolean(g?.pausedAt),
  }
}
export type Goals = ReturnType<typeof serializeGoals>

const TARGET_LABELS = {
  minutes: 'Study time',
  days: 'Learning days',
  topics: 'Roadmap topics',
  lessons: 'Course lessons',
  quizzes: 'Quizzes',
  milestones: 'Project milestones',
} as const

/* ---------- Dates in the learner's zone ---------- */

export function calendarOf(user: Pick<UserDocument, 'settings'>, now = new Date()) {
  const zone = safeZone(user.settings?.timezone)
  const local = localParts(now, zone)
  const weekStart = toIsoDate(startOfWeek(parseIsoDate(local.date) as Date))
  return { zone, today: local.date, minutes: local.minutes, weekday: local.weekday, weekStart }
}

const shift = (iso: string, days: number) => toIsoDate(addDays(parseIsoDate(iso) as Date, days))

/* ---------- One week of progress ---------- */

const isLearning = (kind: string) => (learningKinds as readonly string[]).includes(kind)

/**
 * A week's progress against the learner's goals, from the ledger. Only
 * completed learning counts; minutes come only from logged sessions.
 */
export async function weekProgress(userId: Types.ObjectId, goals: Goals, weekStart: string, today: string) {
  const weekEnd = shift(weekStart, 6)
  const activities = await LearningActivityModel.find(
    { user: userId, revokedAt: null, date: { $gte: weekStart, $lte: weekEnd } },
    { kind: 1, date: 1, minutes: 1 },
  ).lean()

  const days = Array.from({ length: 7 }, (_, i) => ({ date: shift(weekStart, i), minutes: 0, activities: 0 }))
  const counts: Record<ActivityKind, number> = { topic: 0, lesson: 0, quiz: 0, task: 0, session: 0, practice: 0, milestone: 0, course: 0, project: 0, submission: 0 }
  for (const a of activities) {
    counts[a.kind as ActivityKind]++
    const day = days.find((d) => d.date === a.date)
    if (!day) continue
    if (a.kind === 'session') day.minutes += a.minutes ?? 0
    if (isLearning(a.kind)) day.activities++
  }
  const todayRow = days.find((d) => d.date === today) ?? { minutes: 0, activities: 0 }
  const minutes = days.reduce((sum, d) => sum + d.minutes, 0)
  const activeDays = days.filter((d) => d.activities > 0).length

  const targets: Array<{ id: keyof typeof TARGET_LABELS; label: string; current: number; target: number; met: boolean }> = []
  const add = (id: keyof typeof TARGET_LABELS, current: number, target: number | null) => {
    if (target) targets.push({ id, label: TARGET_LABELS[id], current, target, met: current >= target })
  }
  add('minutes', minutes, goals.weeklyMinutes)
  add('days', activeDays, goals.daysPerWeek)
  add('topics', counts.topic, goals.weekly.topics)
  add('lessons', counts.lesson, goals.weekly.lessons)
  add('quizzes', counts.quiz, goals.weekly.quizzes)
  add('milestones', counts.milestone, goals.weekly.milestones)

  return {
    weekStart,
    weekEnd,
    days,
    minutes,
    activeDays,
    activities: days.reduce((sum, d) => sum + d.activities, 0),
    counts: { topics: counts.topic, lessons: counts.lesson, quizzes: counts.quiz, tasks: counts.task, sessions: counts.session, practice: counts.practice, milestones: counts.milestone },
    goal: { targets, met: !goals.paused && targets.length > 0 && targets.every((t) => t.met) },
    today: {
      minutes: todayRow.minutes,
      activities: todayRow.activities,
      target: goals.dailyMinutes,
      // With a daily time goal, the day is done when the time is logged; without one, any learning counts.
      met: goals.dailyMinutes ? todayRow.minutes >= goals.dailyMinutes : todayRow.activities > 0,
    },
  }
}

/* ---------- Streak and achievements ---------- */

const streakFilter = (userId: Types.ObjectId) => ({ user: userId, revokedAt: null, countsForStreak: true, kind: { $in: [...learningKinds] } })

export async function streakOf(userId: Types.ObjectId, today: string) {
  const days = await LearningActivityModel.distinct('date', streakFilter(userId))
  return computeStreak(days as string[], today)
}

async function factsFor(userId: Types.ObjectId, streakReached: Map<number, string>, goalWeeks: string[]): Promise<AchievementFacts> {
  const groups = await LearningActivityModel.aggregate<{ _id: string; first: string; count: number }>([
    { $match: { user: userId, revokedAt: null } },
    { $group: { _id: '$kind', first: { $min: '$date' }, count: { $sum: 1 } } },
  ])
  const firstOf: AchievementFacts['firstOf'] = {}
  for (const g of groups) firstOf[g._id as keyof AchievementFacts['firstOf']] = g.first
  const learningTotal = groups.filter((g) => isLearning(g._id)).reduce((sum, g) => sum + g.count, 0)

  // Dates of the 10th and 100th activity, looked up only when reached.
  const nth = new Map<number, string>()
  for (const n of [10, 100]) {
    if (learningTotal < n) continue
    const row = await LearningActivityModel.findOne({ user: userId, revokedAt: null, kind: { $in: [...learningKinds] } }, { date: 1 })
      .sort({ date: 1, at: 1 })
      .skip(n - 1)
      .lean()
    if (row) nth.set(n, row.date)
  }
  return { firstOf, nthActivity: (n) => nth.get(n) ?? null, streakReached, goalWeeks }
}

const LINKS: Record<ActivityKind, (context: string | null) => string | null> = {
  topic: (c) => (c ? `/dashboard/roadmap/${c}` : null),
  lesson: (c) => (c ? `/courses/${c}` : null),
  course: (c) => (c ? `/courses/${c}` : null),
  quiz: (c) => (c ? `/dashboard/quizzes/${c}` : null),
  task: (c) => (c ? `/projects/${c}` : null),
  milestone: (c) => (c ? `/projects/${c}` : null),
  project: (c) => (c ? `/projects/${c}` : null),
  submission: (c) => (c ? `/projects/${c}` : null),
  session: () => null,
  practice: (c) => (c ? `/dashboard/practice/sessions/${c}` : null),
}

/**
 * Brings everything derived from the learner's activity up to date: the
 * ledger, the streak, the weekly goal, achievements, and the notifications for
 * what just happened. Runs after every learning action and before progress is
 * shown, so it is idempotent: repeating it changes nothing and notifies no one.
 *
 * Results earned from older history (for example the first sync of an existing
 * account) are recorded quietly, without notifications.
 */
export async function refreshLearning(user: UserDocument, now = new Date()) {
  const cal = calendarOf(user, now)
  const { added } = await syncActivities(user._id, cal.zone)
  const goals = serializeGoals(user)
  const recent = (date: string) => date >= shift(cal.today, -1)

  const [streak, week] = await Promise.all([streakOf(user._id, cal.today), weekProgress(user._id, goals, cal.weekStart, cal.today)])

  let stats = await LearningStatsModel.findOneAndUpdate(
    { user: user._id },
    { $set: { currentStreak: streak.current, longestStreak: streak.longest, lastActiveDate: streak.lastActiveDate, syncedAt: now } },
    { upsert: true, returnDocument: 'after' },
  ).lean()

  // The weekly goal: recorded once per week, announced once.
  if (week.goal.met && !stats.goalWeeks.includes(cal.weekStart)) {
    const result = await LearningStatsModel.updateOne(
      { user: user._id, goalWeeks: { $ne: cal.weekStart } },
      { $push: { goalWeeks: { $each: [cal.weekStart], $slice: -104 } } },
    )
    if (result.modifiedCount) {
      stats = { ...stats, goalWeeks: [...stats.goalWeeks, cal.weekStart] }
      await notify({
        recipient: user._id,
        category: 'learning',
        type: 'goal.weekly',
        title: 'Weekly goal met',
        message: `You met every target you set for this week: ${week.goal.targets.map((t) => t.label.toLowerCase()).join(', ')}.`,
        link: '/dashboard/progress',
        key: `goal-week:${cal.weekStart}`,
      })
    }
  }

  // Larger results that just happened.
  for (const activity of added) {
    if (!recent(activity.date)) continue
    const announce = {
      course: { title: 'Course completed', message: `You completed every lesson in ${activity.label}.` },
      project: { title: 'Project completed', message: `You marked ${activity.label} complete.` },
      milestone: { title: 'Milestone finished', message: `You finished every task in ${activity.label}.` },
    }[activity.kind as 'course' | 'project' | 'milestone']
    if (announce)
      await notify({ recipient: user._id, category: 'learning', type: `learning.${activity.kind}`, ...announce, link: LINKS[activity.kind](activity.context), key: activity.key })
  }

  // Achievements: earned once, dated by the learning that earned them.
  const facts = await factsFor(user._id, streak.reached, [...stats.goalWeeks].sort())
  const owned = new Set((await UserAchievementModel.find({ user: user._id }, { key: 1 }).lean()).map((a) => a.key))
  for (const definition of achievementCatalog) {
    if (owned.has(definition.key)) continue
    const date = definition.earnedOn(facts)
    if (!date) continue
    try {
      await UserAchievementModel.create({ user: user._id, key: definition.key, date })
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue
      throw error
    }
    if (recent(date))
      await notify({
        recipient: user._id,
        category: 'achievements',
        type: 'achievement',
        title: `Achievement: ${definition.title}`,
        message: definition.description,
        link: '/dashboard/progress#achievements',
        key: `achievement:${definition.key}`,
      })
  }

  return { cal, goals, streak, week, stats }
}

/** Runs refreshLearning after a learning action. A failure here never undoes or fails the action itself. */
export async function trackLearning(user: UserDocument) {
  try {
    await refreshLearning(user)
  } catch (error) {
    console.error('[learning] could not update activity tracking:', error instanceof Error ? error.message : error)
  }
}

/* ---------- Reading progress ---------- */

function serializeActivity(a: Pick<LearningActivityRecord, '_id' | 'kind' | 'label' | 'date' | 'minutes' | 'context' | 'countsForStreak'>) {
  return {
    id: String(a._id),
    kind: a.kind as ActivityKind,
    label: a.label,
    date: a.date,
    minutes: a.minutes ?? null,
    link: LINKS[a.kind as ActivityKind](a.context ?? null),
    countsForStreak: a.countsForStreak,
  }
}

export const ACTIVITY_PAGE_SIZE = 20

export async function listActivities(userId: Types.ObjectId, page: number) {
  const filter = { user: userId, revokedAt: null }
  const [rows, total] = await Promise.all([
    LearningActivityModel.find(filter).sort({ date: -1, at: -1 }).skip((page - 1) * ACTIVITY_PAGE_SIZE).limit(ACTIVITY_PAGE_SIZE).lean(),
    LearningActivityModel.countDocuments(filter),
  ])
  return { activities: rows.map(serializeActivity), page, pageSize: ACTIVITY_PAGE_SIZE, total, hasMore: page * ACTIVITY_PAGE_SIZE < total }
}

export async function achievementsOf(userId: Types.ObjectId) {
  const earned = await UserAchievementModel.find({ user: userId }).sort({ date: -1, createdAt: -1 }).lean()
  const keys = new Set(earned.map((a) => a.key))
  return {
    earned: earned.flatMap((a) => {
      const definition = achievementByKey.get(a.key)
      return definition ? [{ key: a.key, title: definition.title, description: definition.description, date: a.date }] : []
    }),
    remaining: achievementCatalog.filter((a) => !keys.has(a.key)).map((a) => ({ key: a.key, title: a.title, description: a.description })),
  }
}

/** The next planned learning time, in the learner's zone, or null when reminders are off. */
export function nextReminder(user: UserDocument, now = new Date()) {
  const reminder = user.settings?.reminder
  if (!reminder?.enabled || !reminder.days?.length || user.learningGoals?.pausedAt) return null
  const cal = calendarOf(user, now)
  const at = clockToMinutes(reminder.time)
  for (let offset = 0; offset < 8; offset++) {
    const weekday = (cal.weekday + offset) % 7
    if (!reminder.days.includes(weekday)) continue
    if (offset === 0 && cal.minutes > at) continue
    return { date: shift(cal.today, offset), time: reminder.time, timezone: cal.zone }
  }
  return null
}

/** Everything the progress page shows. Brings tracking up to date first. */
export async function learningOverview(user: UserDocument) {
  const { cal, goals, streak, week, stats } = await refreshLearning(user)
  const [recent, achievements, totals] = await Promise.all([
    LearningActivityModel.find({ user: user._id, revokedAt: null }).sort({ date: -1, at: -1 }).limit(8).lean(),
    achievementsOf(user._id),
    LearningActivityModel.aggregate<{ activities: number; minutes: number; days: string[] }>([
      { $match: { user: user._id, revokedAt: null, kind: { $in: [...learningKinds] } } },
      { $group: { _id: null, activities: { $sum: 1 }, minutes: { $sum: { $ifNull: ['$minutes', 0] } }, days: { $addToSet: '$date' } } },
    ]),
  ])
  return {
    timezone: cal.zone,
    timezoneSet: Boolean(user.settings?.timezone),
    today: cal.today,
    goals,
    week,
    streak: { current: streak.current, longest: streak.longest, lastActiveDate: streak.lastActiveDate, activeToday: streak.activeToday },
    totals: { activities: totals[0]?.activities ?? 0, minutes: totals[0]?.minutes ?? 0, activeDays: totals[0]?.days.length ?? 0 },
    goalWeeks: stats.goalWeeks.length,
    recent: recent.map(serializeActivity),
    achievements,
    nextReminder: nextReminder(user),
  }
}

/** The compact version for the dashboard. Tracking is kept current by the actions themselves. */
export async function accountabilitySummary(user: UserDocument) {
  const stats = await LearningStatsModel.findOne({ user: user._id }, { syncedAt: 1 }).lean()
  // The first visit after this feature arrived: bring in the learner's existing history.
  const { cal, goals, streak, week } = stats?.syncedAt
    ? await (async () => {
        const cal = calendarOf(user)
        const goals = serializeGoals(user)
        const [streak, week] = await Promise.all([streakOf(user._id, cal.today), weekProgress(user._id, goals, cal.weekStart, cal.today)])
        return { cal, goals, streak, week }
      })()
    : await refreshLearning(user)
  const achievements = await UserAchievementModel.find({ user: user._id }).sort({ date: -1, createdAt: -1 }).limit(3).lean()
  return {
    today: cal.today,
    goals,
    streak: { current: streak.current, longest: streak.longest, activeToday: streak.activeToday, lastActiveDate: streak.lastActiveDate },
    week: { activeDays: week.activeDays, activities: week.activities, minutes: week.minutes, goal: week.goal, today: week.today },
    achievements: achievements.flatMap((a) => {
      const d = achievementByKey.get(a.key)
      return d ? [{ key: a.key, title: d.title, date: a.date }] : []
    }),
    nextReminder: nextReminder(user),
  }
}
