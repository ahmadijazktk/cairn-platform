import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { aiMessageLimiter, aiWriteLimiter } from '../../middleware/rateLimits.js'
import { aiStatus } from '../ai/aiClient.js'
import { AIUsageModel } from '../ai/aiUsage.model.js'
import { assistantModes } from './assistant.models.js'
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  renameConversation,
  sendMessage,
  suggestions,
} from './assistant.service.js'

export const assistantRouter = Router()
export const aiRouter = Router()
assistantRouter.use(requireAuth)
aiRouter.use(requireAuth)

const user = (req: Request) => getAuth(req).user
const id = (req: Request) => String(req.params.id).slice(0, 30)

const ref = z.string().trim().max(80).regex(/^[a-z0-9-]+$/i).nullish()
const contextSchema = z
  .object({
    career: z.enum(careerPathSlugs).nullish(),
    topicKey: ref,
    projectSlug: ref,
    quizAttemptId: ref,
  })
  .strict()

const createSchema = z
  .object({ title: z.string().trim().max(80).optional(), mode: z.enum(assistantModes).default('general'), context: contextSchema.default({}) })
  .strict()
// The real limit is configurable (AI_MAX_INPUT_CHARS) and checked by the service; this is a hard ceiling.
const messageSchema = z
  .object({ content: z.string().trim().min(1, 'Write a message first.').max(50_000), mode: z.enum(assistantModes).default('general'), context: contextSchema.optional() })
  .strict()
const renameSchema = z.object({ title: z.string().trim().min(1, 'Give the conversation a title.').max(80) }).strict()

assistantRouter.get('/conversations', async (req: Request, res: Response) => {
  res.json({ conversations: await listConversations(user(req)._id) })
})

assistantRouter.post('/conversations', aiWriteLimiter, async (req: Request, res: Response) => {
  res.status(201).json({ conversation: await createConversation(user(req)._id, parse(createSchema, req.body ?? {})) })
})

assistantRouter.get('/conversations/:id', async (req: Request, res: Response) => {
  res.json(await getConversation(user(req)._id, id(req)))
})

assistantRouter.patch('/conversations/:id', aiWriteLimiter, async (req: Request, res: Response) => {
  res.json({ conversation: await renameConversation(user(req)._id, id(req), parse(renameSchema, req.body).title) })
})

assistantRouter.delete('/conversations/:id', aiWriteLimiter, async (req: Request, res: Response) => {
  await deleteConversation(user(req)._id, id(req))
  res.status(204).end()
})

assistantRouter.post('/conversations/:id/messages', aiMessageLimiter, async (req: Request, res: Response) => {
  res.json(await sendMessage(user(req), id(req), parse(messageSchema, req.body)))
})

const suggestionQuery = z.object({ career: z.enum(careerPathSlugs).optional(), topic: ref, project: ref, quizAttempt: ref })
assistantRouter.get('/suggestions', async (req: Request, res: Response) => {
  const q = parse(suggestionQuery, req.query)
  res.json({ suggestions: await suggestions(user(req), { career: q.career, topicKey: q.topic, projectSlug: q.project, quizAttemptId: q.quizAttempt }) })
})

/** Whether AI is available here and how much of today's allowance is left. */
aiRouter.get('/status', async (req: Request, res: Response) => {
  res.json(await aiStatus(user(req)._id))
})

/** The learner's own usage over the last 30 days: requests and reported tokens. Costs stay internal. */
aiRouter.get('/usage', async (req: Request, res: Response) => {
  const since = new Date(Date.now() - 30 * 86_400_000)
  const rows = await AIUsageModel.aggregate<{ _id: string; requests: number; failed: number; tokens: number }>([
    { $match: { user: user(req)._id, createdAt: { $gte: since } } },
    { $group: { _id: '$feature', requests: { $sum: 1 }, failed: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } }, tokens: { $sum: { $ifNull: ['$totalTokens', 0] } } } },
  ])
  res.json({ since: since.toISOString(), features: rows.map((r) => ({ feature: r._id, requests: r.requests, failed: r.failed, reportedTokens: r.tokens })) })
})
