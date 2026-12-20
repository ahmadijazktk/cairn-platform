import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { parse } from '../../lib/validate.js'
import { getAuth, requirePermission } from '../../middleware/auth.js'
import { roles } from '../users/roles.js'
import { changeRole, changeStatus, listUsers, userDetail } from './users.admin.js'

export const usersAdminRouter = Router()
usersAdminRouter.use(requirePermission('users.view'))

const idOf = (req: Request) => String(req.params.id)

usersAdminRouter.get('/', async (req: Request, res: Response) => {
  const query = parse(
    z.object({
      q: z.string().trim().max(100).optional(),
      role: z.enum(roles).optional(),
      status: z.enum(['active', 'suspended']).optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(25),
    }),
    req.query,
  )
  res.json(await listUsers(getAuth(req).user, query))
})

usersAdminRouter.get('/:id', async (req: Request, res: Response) => {
  res.json(await userDetail(getAuth(req).user, idOf(req)))
})

usersAdminRouter.put('/:id/role', requirePermission('users.changeRole'), async (req: Request, res: Response) => {
  const { role } = parse(z.object({ role: z.enum(roles) }).strict(), req.body)
  await changeRole(getAuth(req).user, idOf(req), role)
  res.json(await userDetail(getAuth(req).user, idOf(req)))
})

usersAdminRouter.put('/:id/status', requirePermission('users.suspend'), async (req: Request, res: Response) => {
  const input = parse(
    z
      .object({ status: z.enum(['active', 'suspended']), reason: z.string().trim().max(500).default('') })
      .strict()
      .refine((v) => v.status !== 'suspended' || v.reason.length >= 5, { message: 'Say briefly why the account is suspended.', path: ['reason'] }),
    req.body,
  )
  await changeStatus(getAuth(req).user, idOf(req), input.status, input.reason)
  res.json(await userDetail(getAuth(req).user, idOf(req)))
})
