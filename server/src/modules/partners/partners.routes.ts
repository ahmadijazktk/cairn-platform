import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { partnerLimiter } from '../../middleware/rateLimits.js'
import { cleanText } from '../community/text.js'
import { encourage, endPartnership, listPartners, partnershipWith, requestPartner, respond, setSharing } from './partners.service.js'

const note = (max: number) =>
  z
    .string({ error: 'Write a short message, or leave it empty.' })
    .max(max * 2, `Keep it to ${max} characters.`)
    .transform((v) => cleanText(v).replace(/\s+/g, ' ').trim())
    .refine((v) => v.length <= max, `Keep it to ${max} characters.`)
    .optional()
    .transform((v) => v ?? '')

const requestSchema = z.object({ memberId: z.string({ error: 'Choose a member.' }), message: note(280) }).strict()
const encourageSchema = z.object({ message: note(140) }).strict()
const sharingSchema = z.object({ share: z.boolean({ error: 'Choose whether to share.' }) }).strict()

/** Accountability partners. Every route acts for the signed-in member, on partnerships they are part of. */
export const partnersRouter = Router()
partnersRouter.use(requireAuth)

partnersRouter.get('/', async (req: Request, res: Response) => {
  res.json(await listPartners(getAuth(req).user))
})

partnersRouter.get('/with/:memberId', async (req: Request, res: Response) => {
  res.json(await partnershipWith(getAuth(req).user, String(req.params.memberId)))
})

partnersRouter.post('/requests', partnerLimiter, async (req: Request, res: Response) => {
  const { memberId, message } = parse(requestSchema, req.body)
  res.status(201).json(await requestPartner(getAuth(req).user, memberId, message))
})

partnersRouter.post('/:id/accept', partnerLimiter, async (req: Request, res: Response) => {
  res.json(await respond(getAuth(req).user, String(req.params.id), true))
})

partnersRouter.post('/:id/decline', partnerLimiter, async (req: Request, res: Response) => {
  res.json(await respond(getAuth(req).user, String(req.params.id), false))
})

partnersRouter.delete('/:id', partnerLimiter, async (req: Request, res: Response) => {
  res.json(await endPartnership(getAuth(req).user, String(req.params.id)))
})

partnersRouter.put('/:id/sharing', partnerLimiter, async (req: Request, res: Response) => {
  const { share } = parse(sharingSchema, req.body)
  res.json(await setSharing(getAuth(req).user, String(req.params.id), share))
})

partnersRouter.post('/:id/encourage', partnerLimiter, async (req: Request, res: Response) => {
  const { message } = parse(encourageSchema, req.body)
  res.json(await encourage(getAuth(req).user, String(req.params.id), message))
})
