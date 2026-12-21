import { isValidObjectId, type Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { publishActivity } from '../events/activity.js'
import type { UserDocument } from '../users/user.model.js'
import { type CommentRecord, CommunityCommentModel, CommunityPostModel, CommunityReactionModel, CommunityReportModel, type ReactionKind } from './community.models.js'
import { type Attachment, attachmentView, imagesOn, MAX_COMMENT_IMAGES, releaseImages, resolveAttachments, syncAttachments } from './images.js'
import { authorsFor } from './members.js'
import { postNotFound, readablePost } from './posts.service.js'

const commentNotFound = () => new AppError(404, 'COMMENT_NOT_FOUND', 'That reply could not be found. It may have been deleted.')
const MAX_COMMENTS_SHOWN = 500

/** Keeps the post's reply count and activity time in step with its comments. */
async function refreshPost(postId: Types.ObjectId, touched = false) {
  const count = await CommunityCommentModel.countDocuments({ post: postId, deleted: false, status: 'visible' })
  await CommunityPostModel.updateOne({ _id: postId }, { $set: { commentCount: count, ...(touched ? { lastActivityAt: new Date() } : {}) } })
}

/**
 * A post's replies, oldest first, as a two-level thread. Hidden or removed
 * replies, and replies deleted while they had answers, stay in place as
 * placeholders so the conversation still reads sensibly.
 */
export async function listComments(viewer: UserDocument, postId: string) {
  const post = await readablePost(viewer, postId)
  const comments = await CommunityCommentModel.find({ post: post._id }).sort({ createdAt: 1 }).limit(MAX_COMMENTS_SHOWN).lean<CommentRecord[]>()
  const [author, mine] = await Promise.all([
    authorsFor(comments.flatMap((c) => [c.author, ...(c.replyTo ? [c.replyTo] : [])])),
    CommunityReactionModel.find({ user: viewer._id, targetType: 'comment', target: { $in: comments.map((c) => c._id) } }, { target: 1, kind: 1 }).lean(),
  ])
  const myKinds = new Map<string, ReactionKind[]>()
  for (const r of mine) myKinds.set(String(r.target), [...(myKinds.get(String(r.target)) ?? []), r.kind as ReactionKind])
  const admin = viewer.role === 'admin'

  const view = (c: CommentRecord) => {
    const isMine = viewer._id.equals(c.author)
    const withheld = c.deleted || (c.status !== 'visible' && !isMine && !admin)
    return {
      id: String(c._id),
      parentId: c.parent ? String(c.parent) : null,
      author: withheld ? null : author(c.author),
      replyTo: c.replyTo && !withheld ? { id: String(c.replyTo), name: author(c.replyTo).name } : null,
      body: withheld ? null : c.body,
      images: withheld ? [] : ((c.images ?? []) as Attachment[]).map(attachmentView),
      placeholder: c.deleted ? 'deleted' : withheld ? (c.status === 'removed' ? 'removed' : 'hidden') : null,
      status: c.status,
      reactions: { helpful: c.reactions?.helpful ?? 0, insightful: c.reactions?.insightful ?? 0, celebrate: c.reactions?.celebrate ?? 0 },
      myReactions: myKinds.get(String(c._id)) ?? [],
      isMine: isMine && !c.deleted,
      accepted: post.acceptedComment ? post.acceptedComment.equals(c._id) : false,
      createdAt: c.createdAt.toISOString(),
      editedAt: c.editedAt ? c.editedAt.toISOString() : null,
    }
  }
  type View = ReturnType<typeof view> & { replies: ReturnType<typeof view>[] }
  const top: View[] = []
  const byId = new Map<string, View>()
  for (const c of comments) {
    const v = { ...view(c), replies: [] }
    if (!c.parent) {
      top.push(v)
      byId.set(v.id, v)
    } else byId.get(String(c.parent))?.replies.push(v)
  }
  // Placeholders with nothing under them add nothing to the thread.
  return { comments: top.filter((c) => !(c.placeholder && c.replies.length === 0 && c.placeholder === 'deleted')), total: post.commentCount }
}

export async function addComment(viewer: UserDocument, postId: string, input: { body: string; parentId: string | null; images: string[] }) {
  const post = await readablePost(viewer, postId)
  if (post.status !== 'visible') throw new AppError(409, 'POST_UNAVAILABLE', 'Replies are closed while this post is under review.')
  let parent: CommentRecord | null = null
  if (input.parentId) {
    if (!isValidObjectId(input.parentId)) throw commentNotFound()
    parent = await CommunityCommentModel.findOne({ _id: input.parentId, post: post._id }).lean<CommentRecord>()
    if (!parent || parent.deleted || parent.status !== 'visible') throw commentNotFound()
  }
  // Threads are one level deep: answering a reply joins its top-level comment.
  const root = parent?.parent ?? parent?._id ?? null
  const images = await resolveAttachments(viewer._id, input.images, MAX_COMMENT_IMAGES, null)
  const comment = await CommunityCommentModel.create({ post: post._id, author: viewer._id, parent: root, replyTo: parent?.author ?? null, body: input.body, images } as Record<string, unknown>)
  await syncAttachments({ kind: 'comment', id: comment._id }, images)
  await refreshPost(post._id, true)

  if (parent) await publishActivity({ type: 'community.comment.replied', recipient: parent.author, actor: viewer._id, postId: post._id, commentId: comment._id })
  if (!parent || !parent.author.equals(post.author))
    await publishActivity({ type: 'community.post.commented', recipient: post.author, actor: viewer._id, postId: post._id, commentId: comment._id })
  return listComments(viewer, postId)
}

async function ownComment(viewer: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw commentNotFound()
  const comment = await CommunityCommentModel.findById(id).lean<CommentRecord>()
  if (!comment || comment.deleted || comment.status === 'removed') throw commentNotFound()
  if (!viewer._id.equals(comment.author)) throw new AppError(403, 'NOT_YOUR_COMMENT', 'You can only change your own replies.')
  const post = await CommunityPostModel.findById(comment.post, { status: 1, author: 1 }).lean()
  if (!post) throw postNotFound()
  return comment
}

export async function updateComment(viewer: UserDocument, id: string, input: { body: string; images: string[] }) {
  const comment = await ownComment(viewer, id)
  const images = await resolveAttachments(viewer._id, input.images, MAX_COMMENT_IMAGES, { kind: 'comment', id: comment._id })
  await CommunityCommentModel.updateOne({ _id: comment._id, author: viewer._id }, { $set: { body: input.body, images, editedAt: new Date() } })
  await syncAttachments({ kind: 'comment', id: comment._id }, images, (comment.images ?? []) as Attachment[])
  return listComments(viewer, String(comment.post))
}

/**
 * Deletes the author's reply. A top-level reply that others have answered
 * becomes a "deleted" placeholder; otherwise it is removed completely.
 */
export async function deleteComment(viewer: UserDocument, id: string) {
  const comment = await ownComment(viewer, id)
  const hasReplies = !comment.parent && (await CommunityCommentModel.exists({ parent: comment._id, deleted: false }))
  if (hasReplies) {
    await CommunityCommentModel.updateOne({ _id: comment._id }, { $set: { deleted: true, body: '', images: [] } })
  } else {
    await CommunityCommentModel.deleteOne({ _id: comment._id, author: viewer._id })
    // A deleted parent with no remaining replies is no longer needed.
    if (comment.parent) {
      const left = await CommunityCommentModel.exists({ parent: comment.parent })
      if (!left) await CommunityCommentModel.deleteOne({ _id: comment.parent, deleted: true })
    }
  }
  await releaseImages(imagesOn('comment', [comment._id]))
  await Promise.all([
    CommunityReactionModel.deleteMany({ targetType: 'comment', target: comment._id }),
    CommunityReportModel.deleteMany({ targetType: 'comment', target: comment._id, status: 'open' }),
    CommunityPostModel.updateOne({ _id: comment.post, acceptedComment: comment._id }, { $set: { acceptedComment: null } }),
  ])
  await refreshPost(comment.post)
  return listComments(viewer, String(comment.post))
}
