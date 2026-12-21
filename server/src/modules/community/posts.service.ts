import { isValidObjectId, type PipelineStage, Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import { AppError } from '../../lib/errors.js'
import { publishActivity } from '../events/activity.js'
import { PortfolioEntryModel } from '../portfolio/portfolioEntry.model.js'
import type { UserDocument } from '../users/user.model.js'
import {
  CommunityBookmarkModel,
  CommunityCommentModel,
  CommunityPostModel,
  CommunityReactionModel,
  CommunityReportModel,
  type PostRecord,
  type PostType,
  type ReactionKind,
  reactionKinds,
  UserFollowModel,
} from './community.models.js'
import { type AuthorView, authorsFor, careerRef, careerTitles, type SharedProject, shareableProjects } from './members.js'
import { type Attachment, attachmentView, imagesOn, MAX_POST_IMAGES, releaseImages, resolveAttachments, syncAttachments } from './images.js'
import { fingerprint } from './text.js'

export const postNotFound = () => new AppError(404, 'POST_NOT_FOUND', 'This post could not be found. It may have been deleted.')
const isAdmin = (u: UserDocument) => u.role === 'admin'
const MAX_POSTS_PER_DAY = 20
export const PAGE_SIZE = 20

/* ---------- Serialising ---------- */

/** A plain-text preview of a post's Markdown, for the feed. */
export function excerptOf(body: string, length = 260) {
  const text = body
    .replace(/```[\s\S]*?(```|$)/g, ' [code] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+|^>\s?|^\s*[-*+]\s+|^\s*\d+[.)]\s+/gm, '')
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > length ? `${text.slice(0, length - 1).replace(/\s+\S*$/, '')}…` : text
}

interface ViewerState {
  author: (id: Types.ObjectId) => AuthorView
  mine: Map<string, Set<ReactionKind>>
  bookmarked: Set<string>
  projects: Map<string, SharedProject>
  titles: Map<string, string>
}

async function viewerState(viewer: UserDocument, posts: PostRecord[]): Promise<ViewerState> {
  const ids = posts.map((p) => p._id)
  const entryIds = posts.flatMap((p) => (p.portfolioEntry ? [p.portfolioEntry] : []))
  const [author, reactions, bookmarks, titles, entries] = await Promise.all([
    authorsFor(posts.map((p) => p.author)),
    CommunityReactionModel.find({ user: viewer._id, targetType: 'post', target: { $in: ids } }, { target: 1, kind: 1 }).lean(),
    CommunityBookmarkModel.find({ user: viewer._id, post: { $in: ids } }, { post: 1 }).lean(),
    careerTitles(),
    entryIds.length ? PortfolioEntryModel.find({ _id: { $in: entryIds }, visibility: 'public' }, { user: 1 }).lean() : [],
  ])
  const mine = new Map<string, Set<ReactionKind>>()
  for (const r of reactions) {
    const key = String(r.target)
    if (!mine.has(key)) mine.set(key, new Set())
    mine.get(key)!.add(r.kind as ReactionKind)
  }
  // Shared projects are read live from the author's portfolio and shown only while still public.
  const projects = new Map<string, SharedProject>()
  const owners = [...new Set(entries.map((e) => String(e.user)))]
  for (const owner of owners) for (const p of await shareableProjects(new Types.ObjectId(owner))) projects.set(p.id, p)
  return { author, mine, bookmarked: new Set(bookmarks.map((b) => String(b.post))), projects, titles }
}

function serializePost(p: PostRecord, viewer: UserDocument, s: ViewerState, full: boolean) {
  const isMine = viewer._id.equals(p.author)
  const project = p.portfolioEntry ? (s.projects.get(String(p.portfolioEntry)) ?? null) : null
  return {
    id: String(p._id),
    type: p.type as PostType,
    title: p.title,
    ...(full ? { body: p.body } : { excerpt: excerptOf(p.body), hasCode: p.body.includes('```') }),
    images: ((p.images ?? []) as Attachment[]).map(attachmentView),
    career: careerRef(s.titles, p.career),
    tags: p.tags,
    repoUrl: p.repoUrl ?? null,
    liveUrl: p.liveUrl ?? null,
    project,
    author: s.author(p.author),
    reactions: { helpful: p.reactions?.helpful ?? 0, insightful: p.reactions?.insightful ?? 0, celebrate: p.reactions?.celebrate ?? 0 },
    myReactions: [...(s.mine.get(String(p._id)) ?? [])],
    bookmarked: s.bookmarked.has(String(p._id)),
    commentCount: p.commentCount,
    answered: Boolean(p.acceptedComment),
    acceptedCommentId: p.acceptedComment ? String(p.acceptedComment) : null,
    status: p.status,
    moderationNote: isMine || isAdmin(viewer) ? (p.moderationNote ?? null) : null,
    isMine,
    createdAt: p.createdAt.toISOString(),
    editedAt: p.editedAt ? p.editedAt.toISOString() : null,
    lastActivityAt: p.lastActivityAt.toISOString(),
  }
}
export type PostView = ReturnType<typeof serializePost>

/* ---------- Feed ---------- */

export interface FeedQuery {
  view: 'latest' | 'trending' | 'questions' | 'following' | 'saved' | 'member'
  career?: CareerPathSlug
  type?: PostType
  tag?: string
  q?: string
  member?: string
  unanswered?: boolean
  page: number
}

export async function listPosts(viewer: UserDocument, query: FeedQuery) {
  const filter: Record<string, unknown> = { status: 'visible' }
  if (query.career) filter.career = query.career
  if (query.type) filter.type = query.type
  if (query.view === 'questions') filter.type = 'question'
  if (query.unanswered) filter.acceptedComment = null
  if (query.tag) filter.tags = query.tag
  const skip = (query.page - 1) * PAGE_SIZE

  if (query.view === 'member') {
    if (!query.member || !isValidObjectId(query.member)) throw postNotFound()
    filter.author = new Types.ObjectId(query.member)
    // Members see their own held posts, marked as such; removed posts stay off the profile.
    if (viewer._id.equals(filter.author as Types.ObjectId)) filter.status = { $in: ['visible', 'hidden'] }
  }
  if (query.view === 'following') {
    const follows = await UserFollowModel.find({ follower: viewer._id }, { following: 1 }).lean()
    filter.author = { $in: follows.map((f) => f.following) }
  }

  let posts: PostRecord[]
  let total: number
  if (query.view === 'saved') {
    const marks = await CommunityBookmarkModel.find({ user: viewer._id }, { post: 1 }).sort({ createdAt: -1 }).lean()
    const order = marks.map((m) => String(m.post))
    const found = await CommunityPostModel.find({ ...filter, _id: { $in: marks.map((m) => m.post) }, ...(query.q ? { $text: { $search: query.q } } : {}) }).lean<PostRecord[]>()
    found.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)))
    total = found.length
    posts = found.slice(skip, skip + PAGE_SIZE)
  } else if (query.q) {
    const search = { ...filter, $text: { $search: query.q } }
    ;[posts, total] = await Promise.all([
      CommunityPostModel.find(search, { score: { $meta: 'textScore' } }).sort({ score: { $meta: 'textScore' }, createdAt: -1 }).skip(skip).limit(PAGE_SIZE).lean<PostRecord[]>(),
      CommunityPostModel.countDocuments(search),
    ])
  } else if (query.view === 'trending') {
    // Recent posts ranked by reactions and replies, discounted by age.
    const since = new Date(Date.now() - 30 * 86_400_000)
    const match = { ...filter, lastActivityAt: { $gte: since } }
    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $addFields: {
          _score: {
            $divide: [
              { $add: [1, '$reactions.helpful', '$reactions.insightful', '$reactions.celebrate', { $multiply: [2, '$commentCount'] }] },
              { $pow: [{ $add: [2, { $divide: [{ $subtract: ['$$NOW', '$lastActivityAt'] }, 3_600_000] }] }, 1.2] },
            ],
          },
        },
      },
      { $sort: { _score: -1, createdAt: -1 } },
      { $skip: skip },
      { $limit: PAGE_SIZE },
    ]
    ;[posts, total] = await Promise.all([CommunityPostModel.aggregate<PostRecord>(pipeline), CommunityPostModel.countDocuments(match)])
  } else {
    ;[posts, total] = await Promise.all([
      CommunityPostModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).lean<PostRecord[]>(),
      CommunityPostModel.countDocuments(filter),
    ])
  }

  const state = await viewerState(viewer, posts)
  return { posts: posts.map((p) => serializePost(p, viewer, state, false)), page: query.page, pageSize: PAGE_SIZE, total, hasMore: skip + posts.length < total }
}

/* ---------- One post ---------- */

/** Loads a post the viewer may see: visible to members; hidden or removed only to its author and admins. */
export async function readablePost(viewer: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw postNotFound()
  const post = await CommunityPostModel.findById(id).lean<PostRecord>()
  if (!post) throw postNotFound()
  if (post.status !== 'visible' && !viewer._id.equals(post.author) && !isAdmin(viewer)) throw postNotFound()
  return post
}

export async function getPost(viewer: UserDocument, id: string) {
  const post = await readablePost(viewer, id)
  return serializePost(post, viewer, await viewerState(viewer, [post]), true)
}

async function ownPost(viewer: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw postNotFound()
  const post = await CommunityPostModel.findById(id).lean<PostRecord>()
  if (!post || (post.status === 'removed' && !isAdmin(viewer))) throw postNotFound()
  if (!viewer._id.equals(post.author)) throw new AppError(403, 'NOT_YOUR_POST', 'You can only change your own posts.')
  return post
}

/* ---------- Writing ---------- */

export interface PostInput {
  type: PostType
  title: string
  body: string
  career: CareerPathSlug | null
  tags: string[]
  repoUrl: string | null
  liveUrl: string | null
  projectId: string | null
  images: string[]
}

/** A shared project must be one of the author's own public portfolio entries. */
async function checkProject(viewer: UserDocument, projectId: string | null) {
  if (!projectId) return null
  if (!isValidObjectId(projectId)) throw new AppError(400, 'VALIDATION_ERROR', 'Choose one of your public portfolio projects.', { projectId: 'Choose one of your public portfolio projects.' })
  const entry = await PortfolioEntryModel.findOne({ _id: projectId, user: viewer._id, visibility: 'public' }, { _id: 1 }).lean()
  if (!entry) throw new AppError(400, 'VALIDATION_ERROR', 'Only projects that are public on your portfolio can be shared.', { projectId: 'Only projects that are public on your portfolio can be shared.' })
  return entry._id
}

function checkShape(input: PostInput) {
  if (input.type === 'showcase' && !input.projectId && !input.repoUrl && !input.liveUrl)
    throw new AppError(400, 'VALIDATION_ERROR', 'A project showcase needs a project from your portfolio, a repository link or a live link.', {
      projectId: 'Choose a project, or add a repository or live link.',
    })
}

export async function createPost(viewer: UserDocument, input: PostInput) {
  checkShape(input)
  const since = new Date(Date.now() - 86_400_000)
  const recent = await CommunityPostModel.find({ author: viewer._id, createdAt: { $gte: since } }, { title: 1, body: 1 }).lean()
  if (recent.length >= MAX_POSTS_PER_DAY) throw new AppError(429, 'POST_LIMIT', `You can publish up to ${MAX_POSTS_PER_DAY} posts a day. Please try again tomorrow.`)
  const print = fingerprint(input.title, input.body)
  if (recent.some((r) => fingerprint(r.title, r.body) === print)) throw new AppError(409, 'DUPLICATE_POST', 'You already published this post today.')
  const portfolioEntry = await checkProject(viewer, input.projectId)
  const images = await resolveAttachments(viewer._id, input.images, MAX_POST_IMAGES, null)
  const post = await CommunityPostModel.create({
    images,
    author: viewer._id,
    type: input.type,
    title: input.title,
    body: input.body,
    career: input.career,
    tags: input.tags,
    repoUrl: input.repoUrl,
    liveUrl: input.liveUrl,
    portfolioEntry,
  } as Record<string, unknown>)
  await syncAttachments({ kind: 'post', id: post._id }, images)
  return getPost(viewer, String(post._id))
}

export async function updatePost(viewer: UserDocument, id: string, input: PostInput) {
  const post = await ownPost(viewer, id)
  checkShape(input)
  const portfolioEntry = input.projectId && post.portfolioEntry && String(post.portfolioEntry) === input.projectId ? post.portfolioEntry : await checkProject(viewer, input.projectId)
  const images = await resolveAttachments(viewer._id, input.images, MAX_POST_IMAGES, { kind: 'post', id: post._id })
  await CommunityPostModel.updateOne(
    { _id: post._id, author: viewer._id },
    {
      $set: {
        type: input.type,
        title: input.title,
        body: input.body,
        career: input.career,
        tags: input.tags,
        repoUrl: input.repoUrl,
        liveUrl: input.liveUrl,
        portfolioEntry,
        images,
        editedAt: new Date(),
        ...(input.type !== 'question' ? { acceptedComment: null } : {}),
      },
    },
  )
  await syncAttachments({ kind: 'post', id: post._id }, images, (post.images ?? []) as Attachment[])
  return getPost(viewer, id)
}

/** Deletes the author's post with everything attached to it. */
export async function deletePost(viewer: UserDocument, id: string) {
  const post = await ownPost(viewer, id)
  const comments = await CommunityCommentModel.find({ post: post._id }, { _id: 1 }).lean()
  const commentIds = comments.map((c) => c._id)
  await Promise.all([
    CommunityReactionModel.deleteMany({ $or: [{ targetType: 'post', target: post._id }, { targetType: 'comment', target: { $in: commentIds } }] }),
    CommunityBookmarkModel.deleteMany({ post: post._id }),
    CommunityReportModel.deleteMany({ status: 'open', $or: [{ targetType: 'post', target: post._id }, { targetType: 'comment', target: { $in: commentIds } }] }),
    CommunityCommentModel.deleteMany({ post: post._id }),
  ])
  await CommunityPostModel.deleteOne({ _id: post._id, author: viewer._id })
  // The post's images and those on its replies are deleted from storage.
  await releaseImages({ $or: [imagesOn('post', [post._id]), imagesOn('comment', commentIds)] })
}

/** The asker marks (or clears) the reply that answered their question. */
export async function acceptAnswer(viewer: UserDocument, id: string, commentId: string | null) {
  const post = await ownPost(viewer, id)
  if (post.type !== 'question') throw new AppError(400, 'NOT_A_QUESTION', 'Only questions can have an accepted answer.')
  let accepted: Types.ObjectId | null = null
  if (commentId) {
    if (!isValidObjectId(commentId)) throw new AppError(404, 'COMMENT_NOT_FOUND', 'That reply could not be found.')
    const comment = await CommunityCommentModel.findOne({ _id: commentId, post: post._id, status: 'visible', deleted: false }).lean()
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'That reply could not be found.')
    if (comment.author.equals(viewer._id)) throw new AppError(400, 'OWN_ANSWER', 'Choose a reply from someone else.')
    accepted = comment._id
    await publishActivity({ type: 'community.answer.accepted', recipient: comment.author, actor: viewer._id, postId: post._id, commentId: comment._id })
  }
  await CommunityPostModel.updateOne({ _id: post._id }, { $set: { acceptedComment: accepted } })
  return getPost(viewer, id)
}

/* ---------- Reactions and bookmarks ---------- */

/**
 * Adds or removes one reaction. The unique index stops duplicates; counters
 * only move when a reaction was really added or removed. Members can't react
 * to their own content.
 */
export async function setReaction(viewer: UserDocument, targetType: 'post' | 'comment', id: string, kind: ReactionKind, on: boolean) {
  if (!reactionKinds.includes(kind) || !isValidObjectId(id)) throw postNotFound()
  const Model = targetType === 'post' ? CommunityPostModel : CommunityCommentModel
  const target = await (Model as typeof CommunityPostModel).findOne({ _id: id, status: 'visible' }, { author: 1, post: 1, deleted: 1 }).lean<{ _id: Types.ObjectId; author: Types.ObjectId; post?: Types.ObjectId; deleted?: boolean }>()
  if (!target || target.deleted) throw targetType === 'post' ? postNotFound() : new AppError(404, 'COMMENT_NOT_FOUND', 'That reply could not be found.')
  if (target.post) {
    const parent = await CommunityPostModel.exists({ _id: target.post, status: 'visible' })
    if (!parent) throw postNotFound()
  }
  if (target.author.equals(viewer._id)) throw new AppError(400, 'OWN_CONTENT', 'You can’t react to your own posts or replies.')
  const key = { user: viewer._id, targetType, target: target._id, kind }
  let change = 0
  if (on) {
    try {
      const r = await CommunityReactionModel.updateOne(key, { $setOnInsert: key }, { upsert: true })
      change = r.upsertedCount
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error // a simultaneous duplicate: already counted
    }
  } else {
    change = -(await CommunityReactionModel.deleteOne(key)).deletedCount
  }
  if (change > 0 && targetType === 'post')
    await publishActivity({ type: 'community.post.reacted', recipient: target.author, actor: viewer._id, postId: target._id, kind })
  const updated = change
    ? await (Model as typeof CommunityPostModel).findOneAndUpdate({ _id: target._id }, { $inc: { [`reactions.${kind}`]: change } }, { returnDocument: 'after', projection: { reactions: 1 } }).lean()
    : await (Model as typeof CommunityPostModel).findById(target._id, { reactions: 1 }).lean()
  const mine = await CommunityReactionModel.find({ user: viewer._id, targetType, target: target._id }, { kind: 1 }).lean()
  const r = updated?.reactions
  return { reactions: { helpful: Math.max(0, r?.helpful ?? 0), insightful: Math.max(0, r?.insightful ?? 0), celebrate: Math.max(0, r?.celebrate ?? 0) }, myReactions: mine.map((m) => m.kind) }
}

export async function setBookmark(viewer: UserDocument, id: string, on: boolean) {
  if (!isValidObjectId(id)) throw postNotFound()
  if (on) {
    const post = await CommunityPostModel.exists({ _id: id, status: 'visible' })
    if (!post) throw postNotFound()
    await CommunityBookmarkModel.updateOne({ user: viewer._id, post: post._id }, { $setOnInsert: { user: viewer._id, post: post._id } }, { upsert: true })
  } else {
    await CommunityBookmarkModel.deleteOne({ user: viewer._id, post: new Types.ObjectId(id) })
  }
  return { bookmarked: on }
}

/* ---------- Career spaces ---------- */

/** Every career path from the existing catalogue, with how many visible posts it has. */
export async function careerSpaces() {
  const [titles, counts] = await Promise.all([
    careerTitles(),
    CommunityPostModel.aggregate<{ _id: string; posts: number; questions: number; latest: Date }>([
      { $match: { status: 'visible', career: { $ne: null } } },
      { $group: { _id: '$career', posts: { $sum: 1 }, questions: { $sum: { $cond: [{ $eq: ['$type', 'question'] }, 1, 0] } }, latest: { $max: '$createdAt' } } },
    ]),
  ])
  const byCareer = new Map(counts.map((c) => [c._id, c]))
  return [...titles.entries()]
    .map(([slug, title]) => {
      const c = byCareer.get(slug)
      return { slug, title, posts: c?.posts ?? 0, questions: c?.questions ?? 0, latestAt: c?.latest ? c.latest.toISOString() : null }
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}

/** Tags in use on visible posts, most used first. */
export async function popularTags(career?: CareerPathSlug) {
  const rows = await CommunityPostModel.aggregate<{ _id: string; count: number }>([
    { $match: { status: 'visible', ...(career ? { career } : {}) } },
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 12 },
  ])
  return rows.map((r) => ({ tag: r._id, count: r.count }))
}
