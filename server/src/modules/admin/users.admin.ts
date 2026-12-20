/**
 * Account management for staff. Admins see everything below; moderators see
 * names, roles and activity but no email addresses, and may only suspend or
 * reactivate learners. Nobody can change their own role or status, and the
 * last active admin can never be demoted or suspended.
 */
import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { recordAudit } from '../audit/audit.service.js'
import { AuditLogModel } from '../audit/auditLog.model.js'
import { revokeUserSessions } from '../auth/session.service.js'
import { SessionModel } from '../auth/session.model.js'
import { CareerProgressModel } from '../careers/careerProgress.model.js'
import { CommunityCommentModel, CommunityPostModel, CommunityReportModel } from '../community/community.models.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import { LearningActivityModel, LearningStatsModel } from '../learning/tracking.models.js'
import { SubmissionModel } from '../projects/submission.model.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { can, type Role } from '../users/roles.js'
import { type UserDocument, UserModel } from '../users/user.model.js'

export const userNotFound = () => new AppError(404, 'USER_NOT_FOUND', 'That account could not be found.')
const refuse = (message: string) => new AppError(403, 'NOT_ALLOWED', message)
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface ListQuery {
  q?: string
  role?: Role
  status?: 'active' | 'suspended'
  page: number
  pageSize: number
}

type Lean = {
  _id: Types.ObjectId
  email: string
  role: string
  status: string
  createdAt: Date
  lastLoginAt?: Date | null
  profile: { fullName: string; avatarUrl?: string | null; careerPath?: string | null }
  suspension?: { reason?: string | null; at: Date; by?: Types.ObjectId | null } | null
}

function summaryOf(u: Lean, viewer: UserDocument) {
  return {
    id: String(u._id),
    name: u.profile.fullName,
    email: can(viewer.role, 'users.viewEmail') ? u.email : null,
    avatarUrl: u.profile.avatarUrl ?? null,
    careerPath: u.profile.careerPath ?? null,
    role: u.role as Role,
    status: u.status as 'active' | 'suspended',
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  }
}

const listProjection = { email: 1, role: 1, status: 1, createdAt: 1, lastLoginAt: 1, 'profile.fullName': 1, 'profile.avatarUrl': 1, 'profile.careerPath': 1, suspension: 1 }

export async function listUsers(viewer: UserDocument, q: ListQuery) {
  const match: Record<string, unknown> = {}
  if (q.role) match.role = q.role
  if (q.status) match.status = q.status
  if (q.q) {
    const pattern = new RegExp(escapeRegex(q.q), 'i')
    // Moderators cannot search by email, so the search cannot reveal addresses.
    match.$or = can(viewer.role, 'users.viewEmail') ? [{ 'profile.fullName': pattern }, { email: pattern }] : [{ 'profile.fullName': pattern }]
  }
  const [items, total] = await Promise.all([
    UserModel.find(match, listProjection).sort({ createdAt: -1, _id: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean<Lean[]>(),
    UserModel.countDocuments(match),
  ])
  return { items: items.map((u) => summaryOf(u, viewer)), total, page: q.page, pageSize: q.pageSize }
}

async function loadUser(id: string) {
  if (!isValidObjectId(id)) throw userNotFound()
  const user = await UserModel.findById(id)
  if (!user) throw userNotFound()
  return user
}

/** Account details and a summary of activity. Never includes the password hash, sessions' tokens or private settings. */
export async function userDetail(viewer: UserDocument, id: string) {
  const user = await loadUser(id)
  const _id = user._id
  const [progress, enrollments, quizzes, projects, submissions, posts, comments, reportsFiled, reportsAgainst, sessions, stats, lastActivity, audit] = await Promise.all([
    CareerProgressModel.find({ user: _id }, { careerSlug: 1, completedTopics: 1 }).lean(),
    EnrollmentModel.countDocuments({ user: _id }),
    QuizAttemptModel.countDocuments({ user: _id, submittedAt: { $ne: null } }),
    UserProjectModel.find({ user: _id }, { status: 1, completedAt: 1 }).lean(),
    SubmissionModel.countDocuments({ user: _id }),
    CommunityPostModel.countDocuments({ author: _id }),
    CommunityCommentModel.countDocuments({ author: _id, deleted: false }),
    CommunityReportModel.countDocuments({ reporter: _id }),
    CommunityReportModel.aggregate<{ _id: string; n: number }>([{ $match: { targetAuthor: _id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    SessionModel.countDocuments({ user: _id, expiresAt: { $gt: new Date() } }),
    LearningStatsModel.findOne({ user: _id }, { currentStreak: 1, longestStreak: 1, lastActiveDate: 1 }).lean(),
    LearningActivityModel.findOne({ user: _id, revokedAt: null }, { at: 1 }).sort({ at: -1 }).lean(),
    can(viewer.role, 'audit.view')
      ? AuditLogModel.find({ targetType: 'user', targetId: String(_id) }).sort({ createdAt: -1 }).limit(20).lean()
      : Promise.resolve([]),
  ])
  const against = Object.fromEntries(reportsAgainst.map((r) => [r._id, r.n]))
  const by = user.suspension?.by ? await UserModel.findById(user.suspension.by, { 'profile.fullName': 1 }).lean() : null
  return {
    user: {
      ...summaryOf(user.toObject() as unknown as Lean, viewer),
      experienceLevel: user.profile.experienceLevel ?? null,
      emailVerified: Boolean(user.emailVerifiedAt),
      portfolioPublic: user.portfolio?.visibility === 'public',
      suspension: user.suspension ? { reason: user.suspension.reason ?? '', at: user.suspension.at.toISOString(), by: by?.profile.fullName ?? null } : null,
      isSelf: viewer._id.equals(_id),
    },
    activity: {
      careersFollowed: progress.length,
      topicsCompleted: progress.reduce((n, p) => n + (p.completedTopics?.length ?? 0), 0),
      coursesEnrolled: enrollments,
      quizzesSubmitted: quizzes,
      projectsStarted: projects.length,
      projectsCompleted: projects.filter((p) => p.completedAt).length,
      submissions,
      posts,
      comments,
      reportsFiled,
      reportsAgainst: { open: against.open ?? 0, actioned: against.actioned ?? 0, dismissed: against.dismissed ?? 0 },
      activeSessions: sessions,
      currentStreak: stats?.currentStreak ?? 0,
      longestStreak: stats?.longestStreak ?? 0,
      lastLearningAt: lastActivity?.at?.toISOString() ?? null,
    },
    history: audit.map((a) => ({ id: String(a._id), action: a.action, actorRole: a.actorRole, metadata: a.metadata ?? {}, createdAt: a.createdAt.toISOString() })),
  }
}

async function otherActiveAdmins(exceptId: Types.ObjectId) {
  return UserModel.countDocuments({ role: 'admin', status: 'active', _id: { $ne: exceptId } })
}

export async function changeRole(actor: UserDocument, id: string, role: Role) {
  const user = await loadUser(id)
  if (actor._id.equals(user._id)) throw refuse('You can’t change your own role. Ask another admin.')
  if (user.role === role) return user
  if (user.role === 'admin' && (await otherActiveAdmins(user._id)) === 0) throw refuse('CAIRN needs at least one active admin.')
  const from = user.role
  user.role = role
  await user.save()
  await recordAudit(actor, { action: 'user.role.changed', targetType: 'user', targetId: user._id, metadata: { from, to: role } })
  return user
}

export async function changeStatus(actor: UserDocument, id: string, status: 'active' | 'suspended', reason: string) {
  const user = await loadUser(id)
  if (actor._id.equals(user._id)) throw refuse('You can’t suspend or reactivate your own account.')
  if (actor.role !== 'admin' && user.role !== 'learner') throw refuse('Moderators can only suspend or reactivate learner accounts.')
  if (user.status === status) return user
  if (status === 'suspended') {
    if (user.role === 'admin' && (await otherActiveAdmins(user._id)) === 0) throw refuse('CAIRN needs at least one active admin.')
    user.status = 'suspended'
    user.suspension = { reason, at: new Date(), by: actor._id } as typeof user.suspension
    await user.save()
    // Signed out everywhere at once; suspended accounts cannot sign in or hold a session.
    await revokeUserSessions(user.id)
  } else {
    user.status = 'active'
    user.suspension = null
    await user.save()
  }
  await recordAudit(actor, { action: status === 'suspended' ? 'user.suspended' : 'user.reactivated', targetType: 'user', targetId: user._id, metadata: { reason: reason || null, role: user.role } })
  return user
}
