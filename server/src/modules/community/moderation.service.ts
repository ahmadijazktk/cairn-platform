import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { recordAudit } from '../audit/audit.service.js'
import { publishActivity } from '../events/activity.js'
import { autoHoldThreshold } from '../platform/platform.service.js'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { CommunityCommentModel, CommunityPostModel, CommunityReportModel, type ReportRecord, reportReasons } from './community.models.js'
import { authorsFor } from './members.js'
import { type Attachment, attachmentView } from './images.js'
import { excerptOf } from './posts.service.js'


type Target = 'post' | 'comment'
const notFound = (t: Target) => new AppError(404, t === 'post' ? 'POST_NOT_FOUND' : 'COMMENT_NOT_FOUND', 'That content could not be found.')

async function loadTarget(targetType: Target, id: string) {
  if (!isValidObjectId(id)) throw notFound(targetType)
  const doc =
    targetType === 'post'
      ? await CommunityPostModel.findById(id, { author: 1, status: 1, title: 1, body: 1 }).lean()
      : await CommunityCommentModel.findById(id, { author: 1, status: 1, body: 1, post: 1, deleted: 1 }).lean()
  if (!doc || ('deleted' in doc && doc.deleted)) throw notFound(targetType)
  return doc as { _id: Types.ObjectId; author: Types.ObjectId; status: string; title?: string; body: string; post?: Types.ObjectId }
}

export async function report(viewer: UserDocument, input: { targetType: Target; targetId: string; reason: (typeof reportReasons)[number]; details: string }) {
  const target = await loadTarget(input.targetType, input.targetId)
  if (target.status === 'removed') throw notFound(input.targetType)
  if (target.author.equals(viewer._id)) throw new AppError(400, 'OWN_CONTENT', 'You can’t report your own content. You can edit or delete it instead.')
  if (input.reason === 'other' && input.details.length < 10)
    throw new AppError(400, 'VALIDATION_ERROR', 'Tell us briefly what is wrong.', { details: 'Describe the problem in at least 10 characters.' })
  try {
    await CommunityReportModel.create({
      reporter: viewer._id,
      targetType: input.targetType,
      target: target._id,
      targetAuthor: target.author,
      reason: input.reason,
      details: input.details,
    } as Record<string, unknown>)
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError(409, 'ALREADY_REPORTED', 'You have already reported this. A moderator will review it.')
    throw error
  }
  // Several members flagging the same thing hides it until a moderator decides (the number is a platform setting).
  const [open, threshold] = await Promise.all([CommunityReportModel.countDocuments({ targetType: input.targetType, target: target._id, status: 'open' }), autoHoldThreshold()])
  let held = false
  if (open >= threshold && target.status === 'visible') {
    const Model = input.targetType === 'post' ? CommunityPostModel : CommunityCommentModel
    await (Model as typeof CommunityPostModel).updateOne(
      { _id: target._id, status: 'visible' },
      { $set: { status: 'hidden', ...(input.targetType === 'post' ? { moderationNote: 'Hidden automatically after several reports, until a moderator reviews it.' } : {}) } },
    )
    held = true
  }
  return { reported: true, held }
}

/* ---------- Admin ---------- */

/** Open (or resolved) reports grouped by the content they are about, most reported first. */
export async function reportQueue(status: 'open' | 'actioned' | 'dismissed', targetType?: Target) {
  const reports = await CommunityReportModel.find({ status, ...(targetType && { targetType }) }).sort({ createdAt: -1 }).limit(500).lean<ReportRecord[]>()
  const groups = new Map<string, ReportRecord[]>()
  for (const r of reports) {
    const key = `${r.targetType}:${String(r.target)}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const postIds = reports.filter((r) => r.targetType === 'post').map((r) => r.target)
  const commentIds = reports.filter((r) => r.targetType === 'comment').map((r) => r.target)
  const [posts, comments] = await Promise.all([
    CommunityPostModel.find({ _id: { $in: postIds } }, { title: 1, body: 1, status: 1, author: 1, images: 1 }).lean(),
    CommunityCommentModel.find({ _id: { $in: commentIds } }, { body: 1, status: 1, author: 1, post: 1, images: 1 }).lean(),
  ])
  const author = await authorsFor([...reports.map((r) => r.reporter), ...reports.map((r) => r.targetAuthor), ...reports.flatMap((r) => (r.resolvedBy ? [r.resolvedBy] : []))])
  // How often each author has been reported before, so moderators can see repeat problems.
  const authorIds = [...new Set(reports.map((r) => String(r.targetAuthor)))].map((id) => new Types.ObjectId(id))
  const history = await CommunityReportModel.aggregate<{ _id: Types.ObjectId; actioned: number; total: number }>([
    { $match: { targetAuthor: { $in: authorIds } } },
    { $group: { _id: '$targetAuthor', total: { $sum: 1 }, actioned: { $sum: { $cond: [{ $eq: ['$status', 'actioned'] }, 1, 0] } } } },
  ])
  const historyOf = new Map(history.map((h) => [String(h._id), { reports: h.total, actioned: h.actioned }]))
  // Moderators see the real name and account state, even for suspended authors.
  const accounts = new Map(
    (await UserModel.find({ _id: { $in: authorIds } }, { 'profile.fullName': 1, status: 1, role: 1 }).lean()).map((u) => [String(u._id), u]),
  )
  const accountOf = (id: Types.ObjectId) => {
    const u = accounts.get(String(id))
    return u ? { id: String(id), name: u.profile.fullName, accountStatus: u.status as 'active' | 'suspended', role: u.role } : { id: String(id), name: 'Deleted account', accountStatus: 'deleted' as const, role: null }
  }
  const postById = new Map(posts.map((p) => [String(p._id), p]))
  const commentById = new Map(comments.map((c) => [String(c._id), c]))
  const items = [...groups.values()].map((group) => {
    const first = group[0]!
    const id = String(first.target)
    const content = first.targetType === 'post' ? postById.get(id) : commentById.get(id)
    return {
      targetType: first.targetType as Target,
      targetId: id,
      postId: first.targetType === 'post' ? id : content && 'post' in content ? String(content.post) : null,
      title: content && 'title' in content ? content.title : null,
      excerpt: content ? excerptOf(content.body, 400) : null,
      // Moderators review attached images too, whatever the content's status.
      images: ((content?.images ?? []) as Attachment[]).map(attachmentView),
      contentStatus: content?.status ?? 'deleted',
      author: { ...accountOf(first.targetAuthor), history: historyOf.get(String(first.targetAuthor)) ?? { reports: 0, actioned: 0 } },
      reports: group.map((r) => ({ id: String(r._id), reason: r.reason, details: r.details, reporter: author(r.reporter).name, createdAt: r.createdAt.toISOString() })),
      resolution: first.resolvedAt
        ? { action: first.action, note: first.resolutionNote ?? null, by: first.resolvedBy ? author(first.resolvedBy).name : null, at: first.resolvedAt.toISOString() }
        : null,
      latestAt: first.createdAt.toISOString(),
    }
  })
  return items.sort((a, b) => b.reports.length - a.reports.length || b.latestAt.localeCompare(a.latestAt))
}

/**
 * A moderator decision on one post or comment. hide: held from members;
 * remove: taken down; restore: visible again; dismiss: the reports were
 * unfounded (content stays or is restored). Open reports are resolved with it.
 */
export async function moderate(admin: UserDocument, input: { targetType: Target; targetId: string; action: 'hide' | 'remove' | 'restore' | 'dismiss'; note: string }) {
  const target = await loadTarget(input.targetType, input.targetId)
  const nextStatus = input.action === 'hide' ? 'hidden' : input.action === 'remove' ? 'removed' : 'visible'
  const Model = input.targetType === 'post' ? CommunityPostModel : CommunityCommentModel
  const note = input.note || (input.action === 'remove' ? 'Removed by a moderator for breaking the community guidelines.' : input.action === 'hide' ? 'Hidden by a moderator while it is reviewed.' : null)
  await (Model as typeof CommunityPostModel).updateOne(
    { _id: target._id },
    { $set: { status: nextStatus, ...(input.targetType === 'post' ? { moderationNote: nextStatus === 'visible' ? null : note } : {}) } },
  )
  if (input.targetType === 'comment' && target.post) {
    const count = await CommunityCommentModel.countDocuments({ post: target.post, deleted: false, status: 'visible' })
    await CommunityPostModel.updateOne({ _id: target.post }, { $set: { commentCount: count } })
  }
  const resolved = await CommunityReportModel.updateMany(
    { targetType: input.targetType, target: target._id, status: 'open' },
    { $set: { status: input.action === 'dismiss' ? 'dismissed' : 'actioned', action: input.action, resolvedBy: admin._id, resolvedAt: new Date(), resolutionNote: input.note || null } },
  )
  await recordAudit(admin, {
    action: `moderation.${input.action}`,
    targetType: input.targetType,
    targetId: target._id,
    metadata: { from: target.status, to: nextStatus, reportsResolved: resolved.modifiedCount, note: input.note || null, author: String(target.author) },
  })
  if (input.action !== 'dismiss' && target.status !== nextStatus)
    await publishActivity({ type: 'community.content.moderated', recipient: target.author, actor: admin._id, targetType: input.targetType, targetId: new Types.ObjectId(String(target._id)), action: input.action })
  return { status: nextStatus, reportsResolved: resolved.modifiedCount }
}
