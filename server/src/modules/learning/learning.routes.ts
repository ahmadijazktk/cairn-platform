import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { createSessionSchema, goalsSchema, sessionIdSchema } from './learning.schemas.js'
import { deleteSession, logSession, updateGoals } from './learning.service.js'

/*
 * Every route acts on the signed-in user; none takes a user id.
 */
export const learningRouter = Router()
learningRouter.use(requireAuth)

learningRouter.put('/goals', async (req: Request, res: Response) => {
  const goals = await updateGoals(getAuth(req).user, parse(goalsSchema, req.body))
  res.json({ goals })
})

learningRouter.post('/sessions', async (req: Request, res: Response) => {
  const session = await logSession(getAuth(req).user, parse(createSessionSchema, req.body))
  res.status(201).json({ session })
})

learningRouter.delete('/sessions/:id', async (req: Request, res: Response) => {
  await deleteSession(getAuth(req).user, parse(sessionIdSchema, req.params.id))
  res.status(204).end()
})
