import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { trackLearning } from '../learning/tracking.service.js'
import { serializeUser } from '../users/user.serializer.js'
import { preferencesSchema, selectPrimarySchema, slugSchema, topicKeySchema } from './careers.schemas.js'
import { careerNotFound, getCareerDetail, getRoadmap, listCareers, listedCareers } from './careers.service.js'
import { CareerPathModel } from './careerPath.model.js'
import {
  completeTopic,
  getProgress,
  listProgress,
  uncompleteTopic,
  updatePreferences,
} from './progress.service.js'

/** Path parameters that are not a known career are a 404, like any unknown page. */
function slugParam(value: unknown) {
  const result = slugSchema.safeParse(value)
  if (!result.success) throw careerNotFound()
  return result.data
}

/** Career catalogue: public reads, plus choosing a primary path when signed in. */
export const careersRouter = Router()

careersRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ careers: await listCareers() })
})

careersRouter.put('/primary', requireAuth, async (req: Request, res: Response) => {
  const { slug } = parse(selectPrimarySchema, req.body)
  const { user } = getAuth(req)
  // A draft career cannot be newly chosen; someone already on it may keep it.
  if (slug && slug !== user.profile.careerPath && !(await CareerPathModel.exists({ slug, ...listedCareers }))) throw careerNotFound()
  user.profile.careerPath = slug
  await user.save()
  res.json({ user: serializeUser(user) })
})

careersRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json({ career: await getCareerDetail(slugParam(req.params.slug)) })
})

/** Roadmap content is public, so learners can explore any path before committing. */
export const roadmapsRouter = Router()

roadmapsRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json(await getRoadmap(slugParam(req.params.slug)))
})

/*
 * Progress always belongs to the signed-in user. No route takes a user id, so
 * nobody can read or change another learner's progress.
 */
export const progressRouter = Router()
progressRouter.use(requireAuth)

progressRouter.get('/', async (req: Request, res: Response) => {
  res.json({ progress: await listProgress(getAuth(req).user) })
})

progressRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json({ progress: await getProgress(getAuth(req).user, slugParam(req.params.slug)) })
})

progressRouter.put('/:slug/topics/:topicKey', async (req: Request, res: Response) => {
  const slug = slugParam(req.params.slug)
  const topicKey = parse(topicKeySchema, req.params.topicKey)
  const progress = await completeTopic(getAuth(req).user, slug, topicKey)
  await trackLearning(getAuth(req).user)
  res.json({ progress })
})

progressRouter.delete('/:slug/topics/:topicKey', async (req: Request, res: Response) => {
  const slug = slugParam(req.params.slug)
  const topicKey = parse(topicKeySchema, req.params.topicKey)
  const progress = await uncompleteTopic(getAuth(req).user, slug, topicKey)
  await trackLearning(getAuth(req).user)
  res.json({ progress })
})

progressRouter.patch('/:slug/preferences', async (req: Request, res: Response) => {
  const slug = slugParam(req.params.slug)
  res.json({ progress: await updatePreferences(getAuth(req).user, slug, parse(preferencesSchema, req.body)) })
})
