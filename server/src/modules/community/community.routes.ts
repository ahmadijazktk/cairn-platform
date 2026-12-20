import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { publicUrlSchema, repoUrlSchema } from '../../lib/urls.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js'
import {
  communityCommentLimiter,
  communityFollowLimiter,
  communityPostLimiter,
  communityReactLimiter,
  communityReportLimiter,
} from '../../middleware/rateLimits.js'
import { addComment, deleteComment, listComments, updateComment } from './comments.service.js'
import { postTypes, reactionKinds, reportReasons } from './community.models.js'
import { follow, followList, memberProfile, shareableProjects, unfollow } from './members.js'
import { moderate, report, reportQueue } from './moderation.service.js'
import {
  acceptAnswer,
  careerSpaces,
  createPost,
  deletePost,
  getPost,
  listPosts,
  popularTags,
  setBookmark,
  setReaction,
  updatePost,
} from './posts.service.js'
import { richText, singleLine, tagsSchema } from './text.js'

/**
 * CAIRN Connect. Everything needs a signed-in member: posts show members'
 * names and pictures, which are shared with the community, not the web.
 */
export const communityRouter = Router()
communityRouter.use(requireAuth)

const me = (req: Request) => getAuth(req).user
const id = (req: Request) => String(req.params.id)
const nullableUrl = (schema: z.ZodType<string>) =>
  z.union([z.literal('').transform(() => null), z.null(), schema]).optional().transform((v) => v ?? null)

const postSchema = z
  .object({
    type: z.enum(postTypes),
    title: singleLine(8, 150, 'The title'),
    body: richText(20, 10_000, 'The post'),
    career: z.enum(careerPathSlugs).nullable().default(null),
    tags: tagsSchema.default([]),
    repoUrl: nullableUrl(repoUrlSchema),
    liveUrl: nullableUrl(publicUrlSchema),
    projectId: z.string().max(40).nullable().default(null),
  })
  .strict()

const feedSchema = z.object({
  view: z.enum(['latest', 'trending', 'questions', 'following', 'saved', 'member']).default('latest'),
  career: z.enum(careerPathSlugs).optional(),
  type: z.enum(postTypes).optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  q: z.string().trim().max(100).optional().transform((v) => v || undefined),
  member: z.string().max(40).optional(),
  unanswered: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).max(500).default(1),
})

const commentSchema = z.object({ body: richText(2, 5000, 'Your reply'), parentId: z.string().max(40).nullable().default(null) }).strict()
const editCommentSchema = z.object({ body: richText(2, 5000, 'Your reply') }).strict()
const kindParam = z.enum(reactionKinds)
const reportSchema = z
  .object({
    targetType: z.enum(['post', 'comment']),
    targetId: z.string().max(40),
    reason: z.enum(reportReasons),
    details: z.string().trim().max(500).default(''),
  })
  .strict()

/* Feed and spaces */
communityRouter.get('/posts', async (req: Request, res: Response) => {
  res.json(await listPosts(me(req), parse(feedSchema, req.query)))
})
communityRouter.get('/spaces', async (_req: Request, res: Response) => {
  res.json({ spaces: await careerSpaces() })
})
communityRouter.get('/tags', async (req: Request, res: Response) => {
  const { career } = parse(z.object({ career: z.enum(careerPathSlugs).optional() }), req.query)
  res.json({ tags: await popularTags(career) })
})

/* Posts */
communityRouter.post('/posts', communityPostLimiter, async (req: Request, res: Response) => {
  res.status(201).json({ post: await createPost(me(req), parse(postSchema, req.body)) })
})
communityRouter.get('/posts/:id', async (req: Request, res: Response) => {
  res.json({ post: await getPost(me(req), id(req)) })
})
communityRouter.put('/posts/:id', communityPostLimiter, async (req: Request, res: Response) => {
  res.json({ post: await updatePost(me(req), id(req), parse(postSchema, req.body)) })
})
communityRouter.delete('/posts/:id', async (req: Request, res: Response) => {
  await deletePost(me(req), id(req))
  res.status(204).end()
})
communityRouter.put('/posts/:id/accepted', async (req: Request, res: Response) => {
  const { commentId } = parse(z.object({ commentId: z.string().max(40).nullable() }).strict(), req.body)
  res.json({ post: await acceptAnswer(me(req), id(req), commentId) })
})
communityRouter.put('/posts/:id/bookmark', communityReactLimiter, async (req: Request, res: Response) => {
  res.json(await setBookmark(me(req), id(req), true))
})
communityRouter.delete('/posts/:id/bookmark', communityReactLimiter, async (req: Request, res: Response) => {
  res.json(await setBookmark(me(req), id(req), false))
})

/* Reactions on posts and comments */
for (const target of ['post', 'comment'] as const) {
  const path = `/${target}s/:id/reactions/:kind`
  communityRouter.put(path, communityReactLimiter, async (req: Request, res: Response) => {
    res.json(await setReaction(me(req), target, id(req), parse(kindParam, req.params.kind), true))
  })
  communityRouter.delete(path, communityReactLimiter, async (req: Request, res: Response) => {
    res.json(await setReaction(me(req), target, id(req), parse(kindParam, req.params.kind), false))
  })
}

/* Comments and replies */
communityRouter.get('/posts/:id/comments', async (req: Request, res: Response) => {
  res.json(await listComments(me(req), id(req)))
})
communityRouter.post('/posts/:id/comments', communityCommentLimiter, async (req: Request, res: Response) => {
  res.status(201).json(await addComment(me(req), id(req), parse(commentSchema, req.body)))
})
communityRouter.patch('/comments/:id', communityCommentLimiter, async (req: Request, res: Response) => {
  res.json(await updateComment(me(req), id(req), parse(editCommentSchema, req.body).body))
})
communityRouter.delete('/comments/:id', async (req: Request, res: Response) => {
  res.json(await deleteComment(me(req), id(req)))
})

/* Members and following */
communityRouter.get('/members/:id', async (req: Request, res: Response) => {
  res.json(await memberProfile(me(req), id(req)))
})
communityRouter.get('/members/:id/:list', async (req: Request, res: Response) => {
  const list = parse(z.enum(['followers', 'following']), req.params.list)
  const { page } = parse(z.object({ page: z.coerce.number().int().min(1).max(500).default(1) }), req.query)
  res.json(await followList(me(req), id(req), list, page))
})
communityRouter.put('/members/:id/follow', communityFollowLimiter, async (req: Request, res: Response) => {
  res.json(await follow(me(req), id(req)))
})
communityRouter.delete('/members/:id/follow', communityFollowLimiter, async (req: Request, res: Response) => {
  res.json(await unfollow(me(req), id(req)))
})
/** The signed-in member's public portfolio projects, for attaching to a post. */
communityRouter.get('/my-projects', async (req: Request, res: Response) => {
  res.json({ projects: await shareableProjects(me(req)._id) })
})

/* Reports */
communityRouter.post('/reports', communityReportLimiter, async (req: Request, res: Response) => {
  res.status(201).json(await report(me(req), parse(reportSchema, req.body)))
})

/* ---------- Moderation (moderators and admins) ---------- */

export const communityAdminRouter = Router()
communityAdminRouter.use(requireAuth, requirePermission('moderation.manage'))

communityAdminRouter.get('/reports', async (req: Request, res: Response) => {
  const { status, type } = parse(
    z.object({ status: z.enum(['open', 'actioned', 'dismissed']).default('open'), type: z.enum(['post', 'comment']).optional() }),
    req.query,
  )
  res.json({ items: await reportQueue(status, type) })
})
communityAdminRouter.post('/moderate', async (req: Request, res: Response) => {
  const input = parse(
    z
      .object({
        targetType: z.enum(['post', 'comment']),
        targetId: z.string().max(40),
        action: z.enum(['hide', 'remove', 'restore', 'dismiss']),
        note: z.string().trim().max(300).default(''),
      })
      .strict(),
    req.body,
  )
  res.json(await moderate(me(req), input))
})
