import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { createSessionSchema, goalsSchema, pageSchema, sessionIdSchema, timezoneSchema } from './learning.schemas.js'
import { deleteSession, logSession, setTimezone, updateGoals } from './learning.service.js'
import { achievementsOf, learningOverview, listActivities, trackLearning } from './tracking.service.js'

/*
 * Every route acts on the signed-in user; none takes a user id.
 */
export const learningRouter = Router()
learningRouter.use(requireAuth)

/** Goals, this week, streak, recent activity and achievements. */
learningRouter.get('/overview', async (req: Request, res: Response) => {
  res.json(await learningOverview(getAuth(req).user))
})

learningRouter.get('/activities', async (req: Request, res: Response) => {
  res.json(await listActivities(getAuth(req).user._id, pageSchema.parse(req.query.page)))
})

learningRouter.get('/achievements', async (req: Request, res: Response) => {
  res.json(await achievementsOf(getAuth(req).user._id))
})

learningRouter.put('/goals', async (req: Request, res: Response) => {
  const { user } = getAuth(req)
  const goals = await updateGoals(user, parse(goalsSchema, req.body))
  // A new target can complete this week's goal straight away.
  await trackLearning(user)
  res.json({ goals })
})

learningRouter.put('/timezone', async (req: Request, res: Response) => {
  const { timezone } = parse(timezoneSchema, req.body)
  res.json(await setTimezone(getAuth(req).user, timezone))
})

learningRouter.post('/sessions', async (req: Request, res: Response) => {
  const { user } = getAuth(req)
  const session = await logSession(user, parse(createSessionSchema, req.body))
  await trackLearning(user)
  res.status(201).json({ session })
})

learningRouter.delete('/sessions/:id', async (req: Request, res: Response) => {
  const { user } = getAuth(req)
  await deleteSession(user, parse(sessionIdSchema, req.params.id))
  await trackLearning(user)
  res.status(204).end()
})
