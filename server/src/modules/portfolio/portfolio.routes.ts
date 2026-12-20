import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { projectWriteLimiter } from '../../middleware/rateLimits.js'
import { createEntrySchema, entryPatchSchema, handleSchema, orderSchema, settingsSchema } from './portfolio.schemas.js'
import {
  addExternalEntry,
  addSubmissionEntry,
  deleteEntry,
  getMyPortfolio,
  getPublicPortfolio,
  portfolioNotFound,
  reorderEntries,
  updateEntry,
  updateSettings,
} from './portfolio.service.js'

const userId = (req: Request) => getAuth(req).user._id

/** The signed-in learner's portfolio editor. */
export const portfolioRouter = Router()
portfolioRouter.use(requireAuth)

portfolioRouter.get('/', async (req: Request, res: Response) => {
  res.json(await getMyPortfolio(userId(req)))
})

portfolioRouter.patch('/settings', projectWriteLimiter, async (req: Request, res: Response) => {
  res.json({ settings: await updateSettings(userId(req), parse(settingsSchema, req.body)) })
})

portfolioRouter.post('/entries', projectWriteLimiter, async (req: Request, res: Response) => {
  const input = parse(createEntrySchema, req.body)
  const entry = input.kind === 'cairn' ? await addSubmissionEntry(userId(req), input.submission) : await addExternalEntry(userId(req), input)
  res.status(201).json({ entry })
})

portfolioRouter.patch('/entries/:id', projectWriteLimiter, async (req: Request, res: Response) => {
  res.json({ entry: await updateEntry(userId(req), String(req.params.id), parse(entryPatchSchema, req.body)) })
})

portfolioRouter.delete('/entries/:id', projectWriteLimiter, async (req: Request, res: Response) => {
  await deleteEntry(userId(req), String(req.params.id))
  res.status(204).end()
})

portfolioRouter.put('/order', projectWriteLimiter, async (req: Request, res: Response) => {
  const { ids } = parse(orderSchema, req.body)
  res.json({ entries: await reorderEntries(userId(req), ids) })
})

/** Public portfolio pages: no sign-in, and only what the owner published. */
export const publicPortfoliosRouter = Router()

publicPortfoliosRouter.get('/:handle', async (req: Request, res: Response) => {
  const handle = handleSchema.safeParse(req.params.handle)
  if (!handle.success) throw portfolioNotFound()
  res.json({ portfolio: await getPublicPortfolio(handle.data) })
})
