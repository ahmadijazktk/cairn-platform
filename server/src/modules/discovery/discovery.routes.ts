import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { aiAssessmentLimiter, aiWriteLimiter } from '../../middleware/rateLimits.js'
import {
  discardDraft,
  explainWithAI,
  getAssessment,
  listAssessments,
  publicQuestionnaire,
  saveAnswers,
  startAssessment,
  submitAssessment,
} from './discovery.service.js'

export const discoveryRouter = Router()
const userId = (req: Request) => getAuth(req).user._id
const id = (req: Request) => String(req.params.id).slice(0, 30)

const startSchema = z.object({ prefill: z.boolean().default(false) }).strict()
const saveSchema = z.object({ answers: z.record(z.string().max(40), z.unknown()), step: z.number().int().min(0).max(20).optional() }).strict()

// The questions are public, so anyone can see what the assessment asks before signing up.
discoveryRouter.get('/questionnaire', (_req: Request, res: Response) => {
  res.json(publicQuestionnaire())
})

discoveryRouter.use('/assessments', requireAuth)

discoveryRouter.get('/assessments', async (req: Request, res: Response) => {
  res.json({ assessments: await listAssessments(userId(req)) })
})

discoveryRouter.post('/assessments', aiWriteLimiter, async (req: Request, res: Response) => {
  const { prefill } = parse(startSchema, req.body ?? {})
  const result = await startAssessment(userId(req), prefill)
  res.status(result.created ? 201 : 200).json({ assessment: result.assessment })
})

discoveryRouter.get('/assessments/:id', async (req: Request, res: Response) => {
  res.json(await getAssessment(userId(req), id(req)))
})

discoveryRouter.patch('/assessments/:id', aiWriteLimiter, async (req: Request, res: Response) => {
  res.json({ assessment: await saveAnswers(userId(req), id(req), parse(saveSchema, req.body)) })
})

discoveryRouter.post('/assessments/:id/submit', aiAssessmentLimiter, async (req: Request, res: Response) => {
  res.json(await submitAssessment(userId(req), id(req)))
})

discoveryRouter.post('/assessments/:id/explain', aiAssessmentLimiter, async (req: Request, res: Response) => {
  res.json(await explainWithAI(userId(req), id(req)))
})

discoveryRouter.delete('/assessments/:id', aiWriteLimiter, async (req: Request, res: Response) => {
  await discardDraft(userId(req), id(req))
  res.status(204).end()
})
