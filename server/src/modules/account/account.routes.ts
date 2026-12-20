import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { accountDeletionLimiter } from '../../middleware/rateLimits.js'
import { clearSessionCookie } from '../auth/cookies.js'
import { deleteOwnAccount } from './account.service.js'

export const accountRouter = Router()
accountRouter.use(requireAuth)

/** Deletes the signed-in account for good. Needs the current password and the word DELETE. */
accountRouter.post('/delete', accountDeletionLimiter, async (req: Request, res: Response) => {
  const { password } = parse(
    z
      .object({
        password: z.string().min(1, 'Enter your password.').max(200),
        confirm: z.literal('DELETE', { error: 'Type DELETE to confirm.' }),
      })
      .strict(),
    req.body,
  )
  await deleteOwnAccount(getAuth(req).user._id, password)
  clearSessionCookie(res)
  res.json({ deleted: true })
})
