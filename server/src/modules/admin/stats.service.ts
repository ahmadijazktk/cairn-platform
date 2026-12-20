/**
 * Platform statistics for the admin overview. Every number is counted from
 * the database at request time; nothing is estimated or sampled.
 *
 * "Active members" in a period = distinct accounts that, during the period,
 * recorded learning activity (topics, lessons, quizzes, project tasks, study
 * sessions), posted or replied in the community, signed in, or used a still-
 * open session. Only the latest sign-in per account is stored, so for past
 * periods the sign-in part can undercount; the activity parts are exact.
 */
import { AIUsageModel } from '../ai/aiUsage.model.js'
import { SessionModel } from '../auth/session.model.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { CommunityCommentModel, CommunityPostModel, CommunityReportModel } from '../community/community.models.js'
import { CourseModel } from '../courses/course.model.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import { LearningActivityModel } from '../learning/tracking.models.js'
import { StudySessionModel } from '../learning/studySession.model.js'
import { NotificationModel } from '../notifications/notification.model.js'
import { ProjectModel } from '../projects/project.model.js'
import { SubmissionModel } from '../projects/submission.model.js'
import { QuizModel } from '../quizzes/quiz.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { ResourceModel } from '../resources/resource.model.js'
import { UserModel } from '../users/user.model.js'

const DAY = 86_400_000

type CountRow = { _id: string | null; n: number }
const byKey = (rows: CountRow[]) => Object.fromEntries(rows.map((r) => [r._id ?? 'none', r.n]))

type Aggregatable = { aggregate: <T>(pipeline: object[]) => PromiseLike<T[]> }

async function statusCounts(model: Aggregatable) {
  const rows = await model.aggregate<CountRow>([{ $group: { _id: '$status', n: { $sum: 1 } } }])
  const c = byKey(rows)
  return { published: c.published ?? 0, draft: c.draft ?? 0, archived: c.archived ?? 0, total: rows.reduce((n, r) => n + r.n, 0) }
}

/** New accounts per day (or per ISO week for ranges over 92 days), with empty buckets filled in. */
async function registrations(from: Date, to: Date) {
  const weekly = to.getTime() - from.getTime() > 92 * DAY
  const format = weekly ? '%G-W%V' : '%Y-%m-%d'
  const rows = await UserModel.aggregate<CountRow>([
    { $match: { createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: { $dateToString: { format, date: '$createdAt', timezone: 'UTC' } }, n: { $sum: 1 } } },
  ])
  const counts = byKey(rows)
  const buckets: Array<{ label: string; start: string; count: number }> = []
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()))
  if (weekly) cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7)) // back to Monday
  const seen = new Set<string>()
  while (cursor < to) {
    const label = weekly ? isoWeek(cursor) : cursor.toISOString().slice(0, 10)
    if (!seen.has(label)) {
      seen.add(label)
      buckets.push({ label, start: cursor.toISOString().slice(0, 10), count: counts[label] ?? 0 })
    }
    cursor.setUTCDate(cursor.getUTCDate() + (weekly ? 7 : 1))
  }
  return { interval: weekly ? ('week' as const) : ('day' as const), buckets }
}

function isoWeek(date: Date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7))
  const week1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((d.getTime() - week1.getTime()) / DAY - 3 + ((week1.getUTCDay() + 6) % 7)) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

async function activeMembers(from: Date, to: Date) {
  const range = { $gte: from, $lt: to }
  const [learning, posts, comments, logins, sessions] = await Promise.all([
    LearningActivityModel.distinct('user', { at: range, revokedAt: null }),
    CommunityPostModel.distinct('author', { createdAt: range }),
    CommunityCommentModel.distinct('author', { createdAt: range }),
    UserModel.distinct('_id', { lastLoginAt: range }),
    SessionModel.distinct('user', { lastSeenAt: range }),
  ])
  const ids = new Set([...learning, ...posts, ...comments, ...logins, ...sessions].map((id) => String(id)))
  return { count: ids.size, learners: new Set(learning.map(String)).size }
}

export async function platformStats(from: Date, to: Date) {
  const range = { $gte: from, $lt: to }
  const [
    usersTotal,
    usersNew,
    roleRows,
    suspended,
    active,
    series,
    careers,
    roadmapTopics,
    resources,
    courses,
    quizzes,
    projects,
    posts,
    comments,
    reportsNew,
    reportsOpen,
    hiddenPosts,
    activityRows,
    quizzesSubmitted,
    enrollments,
    submissions,
    studyMinutes,
    aiRows,
    notificationRows,
  ] = await Promise.all([
    UserModel.countDocuments({}),
    UserModel.countDocuments({ createdAt: range }),
    UserModel.aggregate<CountRow>([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
    UserModel.countDocuments({ status: 'suspended' }),
    activeMembers(from, to),
    registrations(from, to),
    CareerPathModel.aggregate<CountRow>([{ $group: { _id: { $ifNull: ['$status', 'published'] }, n: { $sum: 1 } } }]),
    RoadmapModel.aggregate<{ n: number; stages: number }>([
      { $project: { stages: { $size: '$stages' }, topics: { $sum: { $map: { input: '$stages', as: 's', in: { $size: '$$s.topics' } } } } } },
      { $group: { _id: null, n: { $sum: '$topics' }, stages: { $sum: '$stages' } } },
    ]),
    statusCounts(ResourceModel as unknown as Aggregatable),
    statusCounts(CourseModel as unknown as Aggregatable),
    statusCounts(QuizModel as unknown as Aggregatable),
    statusCounts(ProjectModel as unknown as Aggregatable),
    CommunityPostModel.countDocuments({ createdAt: range }),
    CommunityCommentModel.countDocuments({ createdAt: range }),
    CommunityReportModel.countDocuments({ createdAt: range }),
    CommunityReportModel.countDocuments({ status: 'open' }),
    CommunityPostModel.countDocuments({ status: 'hidden' }),
    LearningActivityModel.aggregate<CountRow>([{ $match: { at: range, revokedAt: null } }, { $group: { _id: '$kind', n: { $sum: 1 } } }]),
    QuizAttemptModel.countDocuments({ submittedAt: range }),
    EnrollmentModel.countDocuments({ createdAt: range }),
    SubmissionModel.countDocuments({ createdAt: range }),
    StudySessionModel.aggregate<{ n: number }>([{ $match: { createdAt: range } }, { $group: { _id: null, n: { $sum: '$minutes' } } }]),
    AIUsageModel.aggregate<{ requests: number; failed: number; users: unknown[]; tokens: number; withTokens: number; cost: number; withCost: number }>([
      { $match: { createdAt: range } },
      {
        $group: {
          _id: null,
          requests: { $sum: 1 },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
          users: { $addToSet: '$user' },
          tokens: { $sum: { $ifNull: ['$totalTokens', 0] } },
          withTokens: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$totalTokens', null] }, null] }, 1, 0] } },
          cost: { $sum: { $ifNull: ['$estimatedCostUsd', 0] } },
          withCost: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$estimatedCostUsd', null] }, null] }, 1, 0] } },
        },
      },
    ]),
    NotificationModel.aggregate<{ _id: string; n: number; read: number; emailed: number }>([
      { $match: { createdAt: range } },
      {
        $group: {
          _id: '$category',
          n: { $sum: 1 },
          read: { $sum: { $cond: [{ $ne: ['$readAt', null] }, 1, 0] } },
          emailed: { $sum: { $cond: [{ $ne: ['$emailedAt', null] }, 1, 0] } },
        },
      },
    ]),
  ])
  const roles = byKey(roleRows)
  const careerCounts = byKey(careers)
  const activity = byKey(activityRows)
  const ai = aiRows[0]
  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    users: {
      total: usersTotal,
      newInRange: usersNew,
      active: active.count,
      activeLearners: active.learners,
      suspended,
      byRole: { learner: roles.learner ?? 0, moderator: roles.moderator ?? 0, admin: roles.admin ?? 0 },
      registrations: series,
    },
    content: {
      careers: { total: careers.reduce((n, r) => n + r.n, 0), published: careerCounts.published ?? 0, draft: careerCounts.draft ?? 0 },
      roadmaps: { stages: roadmapTopics[0]?.stages ?? 0, topics: roadmapTopics[0]?.n ?? 0 },
      resources,
      courses,
      quizzes,
      projects,
    },
    community: { posts, comments, reportsInRange: reportsNew, openReports: reportsOpen, hiddenPosts },
    learning: {
      topics: activity.topic ?? 0,
      lessons: activity.lesson ?? 0,
      quizzes: quizzesSubmitted,
      projectTasks: activity.task ?? 0,
      milestones: activity.milestone ?? 0,
      coursesCompleted: activity.course ?? 0,
      projectsCompleted: activity.project ?? 0,
      studySessions: activity.session ?? 0,
      studyMinutes: studyMinutes[0]?.n ?? 0,
      enrollments,
      submissions,
    },
    ai: ai
      ? {
          requests: ai.requests,
          failed: ai.failed,
          users: ai.users.filter(Boolean).length,
          totalTokens: ai.withTokens ? ai.tokens : null,
          requestsWithTokenCounts: ai.withTokens,
          estimatedCostUsd: ai.withCost ? Math.round(ai.cost * 1e4) / 1e4 : null,
        }
      : { requests: 0, failed: 0, users: 0, totalTokens: null, requestsWithTokenCounts: 0, estimatedCostUsd: null },
    notifications: {
      created: notificationRows.reduce((n, r) => n + r.n, 0),
      read: notificationRows.reduce((n, r) => n + r.read, 0),
      emailed: notificationRows.reduce((n, r) => n + r.emailed, 0),
      byCategory: Object.fromEntries(notificationRows.map((r) => [r._id, r.n])),
    },
  }
}
