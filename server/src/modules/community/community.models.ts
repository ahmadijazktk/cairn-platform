import { attachmentSchema } from './images.js'
import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

/*
 * CAIRN Connect. Members, careers and projects are referenced, never copied:
 * authors are `User` ids, career spaces are the existing career slugs, and a
 * shared project points at the author's existing portfolio entry.
 */

export const postTypes = ['discussion', 'question', 'showcase', 'update', 'advice'] as const
export type PostType = (typeof postTypes)[number]
export const reactionKinds = ['helpful', 'insightful', 'celebrate'] as const
export type ReactionKind = (typeof reactionKinds)[number]
/** visible: shown to members. hidden: held for review (reports or a moderator). removed: taken down by a moderator. */
export const contentStatuses = ['visible', 'hidden', 'removed'] as const
export type ContentStatus = (typeof contentStatuses)[number]

const reactionCountsSchema = new Schema(
  { helpful: { type: Number, default: 0, min: 0 }, insightful: { type: Number, default: 0, min: 0 }, celebrate: { type: Number, default: 0, min: 0 } },
  { _id: false },
)

const postSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: postTypes, required: true },
    title: { type: String, required: true, maxlength: 150 },
    body: { type: String, required: true, maxlength: 10_000 },
    career: { type: String, enum: [...careerPathSlugs, null], default: null },
    tags: { type: [{ type: String, maxlength: 30 }], default: [] },
    repoUrl: { type: String, default: null, maxlength: 500 },
    liveUrl: { type: String, default: null, maxlength: 500 },
    /** A project from the author's own portfolio, shown only while it stays public. */
    portfolioEntry: { type: Schema.Types.ObjectId, ref: 'PortfolioProject', default: null },
    /** Images and screenshots; the files are in image storage (see images.ts). */
    images: { type: [attachmentSchema], default: [] },
    /** For questions: the reply the author marked as the answer. */
    acceptedComment: { type: Schema.Types.ObjectId, ref: 'CommunityComment', default: null },
    reactions: { type: reactionCountsSchema, default: () => ({}) },
    commentCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: contentStatuses, default: 'visible' },
    moderationNote: { type: String, default: null, maxlength: 300 },
    editedAt: { type: Date, default: null },
    /** Creation or the latest comment, for "active" ordering and trending. */
    lastActivityAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true, minimize: false },
)
postSchema.index({ status: 1, createdAt: -1 })
postSchema.index({ status: 1, career: 1, createdAt: -1 })
postSchema.index({ status: 1, type: 1, createdAt: -1 })
postSchema.index({ status: 1, lastActivityAt: -1 })
postSchema.index({ author: 1, createdAt: -1 })
postSchema.index({ tags: 1 })
postSchema.index({ title: 'text', body: 'text', tags: 'text' }, { weights: { title: 5, tags: 3, body: 1 }, name: 'post_text' })

const commentSchema = new Schema(
  {
    post: { type: Schema.Types.ObjectId, ref: 'CommunityPost', required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Replies are one level deep: a reply to a reply attaches to the same top-level comment. */
    parent: { type: Schema.Types.ObjectId, ref: 'CommunityComment', default: null },
    /** Who a reply answers, for the "replying to" label and notifications. */
    replyTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    /** May be empty when the reply is only images. */
    body: { type: String, default: '', maxlength: 5000 },
    images: { type: [attachmentSchema], default: [] },
    reactions: { type: reactionCountsSchema, default: () => ({}) },
    status: { type: String, enum: contentStatuses, default: 'visible' },
    /** Deleted by its author while it still had replies: kept as a placeholder so the thread reads sensibly. */
    deleted: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
)
commentSchema.index({ post: 1, createdAt: 1 })
commentSchema.index({ parent: 1 })
commentSchema.index({ author: 1, createdAt: -1 })

const reactionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment'], required: true },
    target: { type: Schema.Types.ObjectId, required: true },
    kind: { type: String, enum: reactionKinds, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
// One reaction of each kind per member per item.
reactionSchema.index({ user: 1, targetType: 1, target: 1, kind: 1 }, { unique: true })
reactionSchema.index({ targetType: 1, target: 1 })

const bookmarkSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    post: { type: Schema.Types.ObjectId, ref: 'CommunityPost', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
bookmarkSchema.index({ user: 1, post: 1 }, { unique: true })
bookmarkSchema.index({ user: 1, createdAt: -1 })
bookmarkSchema.index({ post: 1 })

const followSchema = new Schema(
  {
    follower: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    following: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
followSchema.index({ follower: 1, following: 1 }, { unique: true })
followSchema.index({ following: 1, createdAt: -1 })

export const reportReasons = ['spam', 'harassment', 'hate', 'inappropriate', 'misinformation', 'off-topic', 'other'] as const
const reportSchema = new Schema(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment'], required: true },
    target: { type: Schema.Types.ObjectId, required: true },
    /** The author of the reported content, so moderators can see repeat problems. */
    targetAuthor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, enum: reportReasons, required: true },
    details: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: ['open', 'actioned', 'dismissed'], default: 'open' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    action: { type: String, enum: ['hide', 'remove', 'restore', 'dismiss', null], default: null },
    /** The moderator's note on the decision, shown in the moderation history. */
    resolutionNote: { type: String, default: null, maxlength: 300 },
  },
  { timestamps: true },
)
// A member reports a piece of content once.
reportSchema.index({ reporter: 1, targetType: 1, target: 1 }, { unique: true })
reportSchema.index({ status: 1, createdAt: -1 })
reportSchema.index({ targetAuthor: 1, createdAt: -1 })
reportSchema.index({ targetType: 1, target: 1, status: 1 })

export type Post = InferSchemaType<typeof postSchema>
export type PostRecord = Post & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export type Comment = InferSchemaType<typeof commentSchema>
export type CommentRecord = Comment & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export type ReportRecord = InferSchemaType<typeof reportSchema> & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }

export const CommunityPostModel = model('CommunityPost', postSchema)
export const CommunityCommentModel = model('CommunityComment', commentSchema)
export const CommunityReactionModel = model('CommunityReaction', reactionSchema)
export const CommunityBookmarkModel = model('CommunityBookmark', bookmarkSchema)
export const UserFollowModel = model('UserFollow', followSchema)
export const CommunityReportModel = model('CommunityReport', reportSchema)
