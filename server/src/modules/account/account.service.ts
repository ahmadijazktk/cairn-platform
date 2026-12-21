/**
 * Permanent account deletion, requested by the account holder.
 *
 * Removed: the account, profile and settings; sessions and reset links;
 * career progress, study sessions, learning history, streaks and
 * achievements; bookmarks, enrollments, quiz attempts, projects, submissions,
 * uploaded images and the portfolio; discovery assessments and results; AI
 * conversations; notifications; accountability partnerships; follows and
 * reactions; the member's community posts (with the replies, reactions,
 * bookmarks and reports on them) and reports they filed.
 *
 * Kept without the person: the member's replies on other people's posts stay
 * as "deleted" placeholders so threads still read sensibly (the text is
 * cleared); AI usage records stay for cost totals with the account link
 * removed; audit log entries keep the bare account id, which no longer
 * resolves to a name or email.
 */
import { releaseImages } from '../community/images.js'
import { PracticeSessionModel, PracticeSetModel, PracticeTopicStatModel } from '../practice/practice.models.js'
import bcrypt from 'bcrypt'
import type { Types } from 'mongoose'
import { AppError, validationError } from '../../lib/errors.js'
import { AIUsageModel } from '../ai/aiUsage.model.js'
import { AIConversationModel, AIMessageModel } from '../assistant/assistant.models.js'
import { recordAudit } from '../audit/audit.service.js'
import { PasswordResetModel } from '../auth/passwordReset.model.js'
import { SessionModel } from '../auth/session.model.js'
import { CareerProgressModel } from '../careers/careerProgress.model.js'
import {
  CommunityBookmarkModel,
  CommunityCommentModel,
  CommunityPostModel,
  CommunityReactionModel,
  CommunityReportModel,
  UserFollowModel,
} from '../community/community.models.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import { CareerAssessmentModel, CareerAssessmentResultModel } from '../discovery/discovery.models.js'
import { LearningActivityModel, LearningStatsModel, UserAchievementModel } from '../learning/tracking.models.js'
import { StudySessionModel } from '../learning/studySession.model.js'
import { NotificationModel } from '../notifications/notification.model.js'
import { PartnershipModel } from '../partners/partnership.model.js'
import { PortfolioEntryModel } from '../portfolio/portfolioEntry.model.js'
import { AvatarModel } from '../profiles/avatar.model.js'
import { ProjectImageModel } from '../projects/projectImage.model.js'
import { SubmissionModel } from '../projects/submission.model.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { BookmarkModel } from '../resources/bookmark.model.js'
import { UserModel } from '../users/user.model.js'

async function removeCommunityFootprint(userId: Types.ObjectId) {
  // Reactions the member gave: take them off the counts they added to.
  const reactions = await CommunityReactionModel.find({ user: userId }, { targetType: 1, target: 1, kind: 1 }).lean()
  for (const r of reactions) {
    const Model = (r.targetType === 'post' ? CommunityPostModel : CommunityCommentModel) as typeof CommunityPostModel
    await Model.updateOne({ _id: r.target, [`reactions.${r.kind}`]: { $gt: 0 } }, { $inc: { [`reactions.${r.kind}`]: -1 } })
  }
  await CommunityReactionModel.deleteMany({ user: userId })

  // The member's own posts go, with everything attached to them.
  const posts = (await CommunityPostModel.find({ author: userId }, { _id: 1 }).lean()).map((p) => p._id)
  const postComments = (await CommunityCommentModel.find({ post: { $in: posts } }, { _id: 1 }).lean()).map((c) => c._id)
  const contentIds = [...posts, ...postComments]
  await Promise.all([
    CommunityReactionModel.deleteMany({ target: { $in: contentIds } }),
    CommunityBookmarkModel.deleteMany({ $or: [{ user: userId }, { post: { $in: posts } }] }),
    CommunityReportModel.deleteMany({ $or: [{ reporter: userId }, { target: { $in: contentIds } }] }),
  ])
  await CommunityCommentModel.deleteMany({ post: { $in: posts } })
  await CommunityPostModel.deleteMany({ _id: { $in: posts } })

  // Replies on other people's posts become empty placeholders; their counts are recomputed.
  const replies = await CommunityCommentModel.find({ author: userId }, { _id: 1, post: 1 }).lean()
  await CommunityCommentModel.updateMany({ author: userId }, { $set: { deleted: true, body: '', images: [] } })
  await CommunityReportModel.deleteMany({ target: { $in: replies.map((r) => r._id) } })
  for (const postId of new Set(replies.map((r) => String(r.post)))) {
    const count = await CommunityCommentModel.countDocuments({ post: postId, deleted: false, status: 'visible' })
    await CommunityPostModel.updateOne({ _id: postId }, { $set: { commentCount: count } })
  }
  await UserFollowModel.deleteMany({ $or: [{ follower: userId }, { following: userId }] })
  // Every image the member uploaded, attached or not, is deleted from storage.
  await releaseImages({ user: userId })
}

export async function deleteOwnAccount(userId: Types.ObjectId, password: string) {
  const user = await UserModel.findById(userId).select('+passwordHash')
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found.')
  if (!(await bcrypt.compare(password, user.passwordHash))) throw validationError({ password: 'Your password is incorrect.' }, 'Your password is incorrect.')
  if (user.role === 'admin' && (await UserModel.countDocuments({ role: 'admin', status: 'active', _id: { $ne: user._id } })) === 0)
    throw new AppError(409, 'LAST_ADMIN', 'You are the only admin. Make someone else an admin before deleting your account.')

  const id = user._id
  // Sign out everywhere first, so nothing else is written for this account while it is removed.
  await SessionModel.deleteMany({ user: id })
  await removeCommunityFootprint(id)
  const byUser = { user: id }
  await Promise.all([
    PasswordResetModel.deleteMany(byUser),
    CareerProgressModel.deleteMany(byUser),
    StudySessionModel.deleteMany(byUser),
    LearningActivityModel.deleteMany(byUser),
    LearningStatsModel.deleteMany(byUser),
    UserAchievementModel.deleteMany(byUser),
    BookmarkModel.deleteMany(byUser),
    EnrollmentModel.deleteMany(byUser),
    QuizAttemptModel.deleteMany(byUser),
    UserProjectModel.deleteMany(byUser),
    SubmissionModel.deleteMany(byUser),
    PracticeSetModel.deleteMany(byUser),
    PracticeSessionModel.deleteMany(byUser),
    PracticeTopicStatModel.deleteMany(byUser),
    ProjectImageModel.deleteMany(byUser),
    PortfolioEntryModel.deleteMany(byUser),
    AvatarModel.deleteMany(byUser),
    CareerAssessmentModel.deleteMany(byUser),
    CareerAssessmentResultModel.deleteMany(byUser),
    AIConversationModel.deleteMany(byUser),
    AIMessageModel.deleteMany(byUser),
    NotificationModel.deleteMany({ $or: [{ user: id }, { actor: id }] }),
    PartnershipModel.deleteMany({ $or: [{ requester: id }, { recipient: id }] }),
    AIUsageModel.updateMany(byUser, { $set: { user: null } }),
  ])
  await recordAudit(user, { action: 'account.deleted', targetType: 'user', targetId: id, metadata: { role: user.role, memberSince: user.createdAt } })
  await user.deleteOne()
}
