import { type Request, type Response, Router } from 'express'
import { careerPathSlugs } from '../../config/catalog.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { trackLearning } from '../learning/tracking.service.js'
import { quizSaveLimiter, quizStartLimiter, quizSubmitLimiter } from '../../middleware/rateLimits.js'
import { keySchema } from '../resources/resources.schemas.js'
import { answersSchema, historyQuerySchema, quizQuerySchema, submitSchema } from './quizzes.schemas.js'
import {
  discardAttempt,
  getAttemptReview,
  getPublishedQuiz,
  getQuizDetail,
  insights,
  listAttempts,
  listQuizzes,
  publicQuestion,
  quizNotFound,
  roadmapQuizzes,
  saveAnswers,
  startAttempt,
  submitAttempt,
} from './quizzes.service.js'

const slugParam = (value: unknown) => {
  const result = keySchema.safeParse(value)
  if (!result.success) throw quizNotFound()
  return result.data
}
const userId = (req: Request) => getAuth(req).user._id

/** Quiz discovery. Every quiz operation needs a signed-in user. */
export const quizzesRouter = Router()
quizzesRouter.use(requireAuth)

quizzesRouter.get('/', async (req: Request, res: Response) => {
  res.json(await listQuizzes(userId(req), parse(quizQuerySchema, req.query)))
})

quizzesRouter.get('/roadmap/:career', async (req: Request, res: Response) => {
  const career = careerPathSlugs.find((slug) => slug === req.params.career)
  if (!career) throw quizNotFound()
  res.json(await roadmapQuizzes(userId(req), career))
})

quizzesRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json(await getQuizDetail(userId(req), slugParam(req.params.slug)))
})

/** The questions as a learner sees them: never the answers or explanations. */
quizzesRouter.get('/:slug/questions', async (req: Request, res: Response) => {
  const quiz = await getPublishedQuiz(slugParam(req.params.slug))
  res.json({ questions: quiz.questions.map(publicQuestion) })
})

quizzesRouter.post('/:slug/attempts', quizStartLimiter, async (req: Request, res: Response) => {
  const result = await startAttempt(userId(req), slugParam(req.params.slug))
  res.status(result.resumed ? 200 : 201).json(result)
})

/** The signed-in user's own attempts. Other users' attempts answer 404. */
export const quizAttemptsRouter = Router()
quizAttemptsRouter.use(requireAuth)

quizAttemptsRouter.get('/', async (req: Request, res: Response) => {
  const { quiz } = parse(historyQuerySchema, req.query)
  res.json(await listAttempts(userId(req), quiz))
})

quizAttemptsRouter.get('/insights', async (req: Request, res: Response) => {
  res.json(await insights(userId(req)))
})

quizAttemptsRouter.get('/:id', async (req: Request, res: Response) => {
  res.json(await getAttemptReview(userId(req), String(req.params.id)))
})

quizAttemptsRouter.put('/:id/answers', quizSaveLimiter, async (req: Request, res: Response) => {
  const { answers } = parse(answersSchema, req.body)
  res.json(await saveAnswers(userId(req), String(req.params.id), answers))
})

quizAttemptsRouter.post('/:id/submit', quizSubmitLimiter, async (req: Request, res: Response) => {
  const { answers } = parse(submitSchema, req.body)
  const review = await submitAttempt(userId(req), String(req.params.id), answers)
  await trackLearning(getAuth(req).user)
  res.json(review)
})

quizAttemptsRouter.delete('/:id', async (req: Request, res: Response) => {
  await discardAttempt(userId(req), String(req.params.id))
  res.status(204).end()
})
