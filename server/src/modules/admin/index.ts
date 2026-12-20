import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import { adminLimiter } from '../../middleware/rateLimits.js'
import { adminRouter as contentRouter } from './admin.routes.js'
import { auditContentChanges } from './auditContent.js'
import { careersAdminRouter } from './careers.admin.js'
import { overviewRouter } from './overview.routes.js'
import { projectsAdminRouter } from './projects.admin.js'
import { quizzesAdminRouter } from './quizzes.admin.js'
import { usersAdminRouter } from './users.routes.js'

/**
 * Everything under /api/admin. Every route needs a signed-in staff member;
 * each sub-router then checks its own permission (see users/roles.ts), so a
 * moderator reaching a content route gets 403, not data.
 */
export const adminApi = Router()
adminApi.use(requireAuth, adminLimiter)
adminApi.use('/users', usersAdminRouter)
adminApi.use('/careers', careersAdminRouter)
adminApi.use('/quizzes', quizzesAdminRouter)
adminApi.use('/projects', projectsAdminRouter)
adminApi.use(overviewRouter)
adminApi.use(auditContentChanges, contentRouter)
