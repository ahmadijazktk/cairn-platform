import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { practiceGenerateLimiter, practiceSubmitLimiter, practiceWriteLimiter } from '../../middleware/rateLimits.js'
import { allowance } from '../ai/aiClient.js'
import { aiConfig, aiLimits } from '../ai/config.js'
import { codeRunnerConfigured } from './codeRunner.js'
import { difficulties, durations, familyNames, focuses, questionCounts } from './practice.models.js'
import {
  deleteSet,
  finishSession,
  generateSet,
  getSession,
  getSet,
  listSessions,
  listSets,
  nextHint,
  regrade,
  revealSolution,
  saveDraft,
  startSession,
  submitAnswer,
  updateSet,
} from './practice.service.js'
import { createReviewSet, practiceSources, practiceStats, recommendations } from './practice.stats.js'

export const practiceRouter = Router()
practiceRouter.use(requireAuth)

const user = (req: Request) => getAuth(req).user
const id = (req: Request) => String(req.params.id).slice(0, 30)
const key = (req: Request) => String(req.params.key).slice(0, 10)
const page = (req: Request) => Math.min(500, Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1))

const slugRef = z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/)
const generateSchema = z
  .object({
    manualTopics: z.array(z.string().trim().min(1).max(60, 'Keep each topic under 60 characters.')).max(12, 'Add at most 12 topics.').default([]),
    notes: z.string().max(1000, 'Keep your notes under 1,000 characters.').default(''),
    career: z.enum(careerPathSlugs).nullable().default(null),
    roadmapTopics: z.array(slugRef).max(20, 'Choose at most 20 roadmap topics.').default([]),
    lessons: z.array(z.object({ course: slugRef, lesson: slugRef }).strict()).max(20, 'Choose at most 20 lessons.').default([]),
    count: z.union(questionCounts.map((n) => z.literal(n)) as [z.ZodLiteral<5>, z.ZodLiteral<10>, z.ZodLiteral<15>, z.ZodLiteral<20>]).default(10),
    difficulty: z.enum(difficulties).default('beginner'),
    duration: z.union(durations.map((n) => z.literal(n)) as [z.ZodLiteral<0>, z.ZodLiteral<15>, z.ZodLiteral<30>, z.ZodLiteral<60>]).default(0),
    families: z.array(z.enum(familyNames as [string, ...string[]])).min(1, 'Choose at least one kind of exercise.').max(6).default(['conceptual', 'coding']),
    focus: z.enum(focuses).default('understanding'),
  })
  .strict()

const answerSchema = z
  .object({
    choices: z.array(z.string().max(20)).max(10).default([]),
    text: z.string().max(8000, 'Keep your answer under 8,000 characters.').default(''),
    code: z.string().max(20_000, 'Keep your code under 20,000 characters.').default(''),
    seconds: z.number().int().min(0).max(4 * 3600).optional(),
  })
  .strict()

const draftSchema = z
  .object({
    current: z.number().int().min(0).max(100).optional(),
    answer: z
      .object({
        key: z.string().max(10),
        choices: z.array(z.string().max(20)).max(10).optional(),
        text: z.string().max(8000).optional(),
        code: z.string().max(20_000).optional(),
        flagged: z.boolean().optional(),
        seconds: z.number().int().min(0).max(3600).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

practiceRouter.get('/status', async (req: Request, res: Response) => {
  const config = aiConfig()
  const limits = aiLimits()
  res.json({
    ai: config
      ? {
          available: true,
          provider: config.label,
          model: config.model,
          sets: await allowance(user(req)._id, 'practice-generation'),
          reviews: await allowance(user(req)._id, 'practice-review'),
        }
      : { available: false, provider: null, model: null, sets: null, reviews: null },
    codeRunner: codeRunnerConfigured(),
    limits: { dailySets: limits.dailyPracticeSets, dailyReviews: limits.dailyPracticeReviews },
  })
})

practiceRouter.get('/sources', async (req: Request, res: Response) => {
  res.json(await practiceSources(user(req), typeof req.query.career === 'string' ? req.query.career : null))
})

practiceRouter.post('/sets/generate', practiceGenerateLimiter, async (req: Request, res: Response) => {
  const input = parse(generateSchema, req.body ?? {})
  res.status(201).json(await generateSet(user(req), { ...input, families: input.families as never }))
})

practiceRouter.post('/sets/review', practiceWriteLimiter, async (req: Request, res: Response) => {
  res.status(201).json(await createReviewSet(user(req)._id))
})

practiceRouter.get('/sets', async (req: Request, res: Response) => {
  res.json(await listSets(user(req)._id, { saved: req.query.saved === 'true', page: page(req) }))
})

practiceRouter.get('/sets/:id', async (req: Request, res: Response) => {
  res.json(await getSet(user(req)._id, id(req)))
})

practiceRouter.patch('/sets/:id', practiceWriteLimiter, async (req: Request, res: Response) => {
  const patch = parse(z.object({ title: z.string().trim().min(1, 'Give the set a name.').max(100).optional(), saved: z.boolean().optional() }).strict(), req.body ?? {})
  res.json({ set: await updateSet(user(req)._id, id(req), patch) })
})

practiceRouter.delete('/sets/:id', practiceWriteLimiter, async (req: Request, res: Response) => {
  await deleteSet(user(req)._id, id(req))
  res.status(204).end()
})

practiceRouter.post('/sets/:id/sessions', practiceWriteLimiter, async (req: Request, res: Response) => {
  const { fresh } = parse(z.object({ fresh: z.boolean().default(false) }).strict(), req.body ?? {})
  res.status(201).json(await startSession(user(req)._id, id(req), fresh))
})

practiceRouter.get('/sessions', async (req: Request, res: Response) => {
  const status = req.query.status === 'in-progress' || req.query.status === 'completed' ? req.query.status : 'all'
  res.json(await listSessions(user(req)._id, { status, page: page(req) }))
})

practiceRouter.get('/sessions/:id', async (req: Request, res: Response) => {
  res.json(await getSession(user(req), id(req)))
})

practiceRouter.patch('/sessions/:id', practiceWriteLimiter, async (req: Request, res: Response) => {
  const draft = parse(draftSchema, req.body ?? {})
  const { key: answerKey = null, ...answer } = draft.answer ?? {}
  res.json(await saveDraft(user(req), id(req), answerKey, { ...answer, current: draft.current }))
})

practiceRouter.post('/sessions/:id/answers/:key/hint', practiceWriteLimiter, async (req: Request, res: Response) => {
  res.json(await nextHint(user(req), id(req), key(req)))
})

practiceRouter.post('/sessions/:id/answers/:key/solution', practiceWriteLimiter, async (req: Request, res: Response) => {
  res.json({ exercise: await revealSolution(user(req), id(req), key(req)) })
})

practiceRouter.post('/sessions/:id/answers/:key/submit', practiceSubmitLimiter, async (req: Request, res: Response) => {
  res.json(await submitAnswer(user(req), id(req), key(req), parse(answerSchema, req.body ?? {})))
})

practiceRouter.post('/sessions/:id/answers/:key/regrade', practiceSubmitLimiter, async (req: Request, res: Response) => {
  res.json(await regrade(user(req), id(req), key(req)))
})

practiceRouter.post('/sessions/:id/finish', practiceWriteLimiter, async (req: Request, res: Response) => {
  res.json(await finishSession(user(req), id(req)))
})

practiceRouter.get('/stats', async (req: Request, res: Response) => {
  res.json(await practiceStats(user(req)._id))
})

practiceRouter.get('/recommendations', async (req: Request, res: Response) => {
  res.json({ recommendations: await recommendations(user(req)) })
})
