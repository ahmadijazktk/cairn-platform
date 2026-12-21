import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { requireTrustedOrigin } from './middleware/security.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { adminApi } from './modules/admin/index.js'
import { accountRouter } from './modules/account/account.routes.js'
import { publicPlatformInfo } from './modules/platform/platform.service.js'
import { aiRouter, assistantRouter } from './modules/assistant/assistant.routes.js'
import { practiceRouter } from './modules/practice/practice.routes.js'
import { discoveryRouter } from './modules/discovery/discovery.routes.js'
import { careersRouter, progressRouter, roadmapsRouter } from './modules/careers/careers.routes.js'
import { coursesRouter, enrollmentsRouter } from './modules/courses/courses.routes.js'
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js'
import { learningRouter } from './modules/learning/learning.routes.js'
import { UPLOADS_DIR } from './modules/profiles/avatar.storage.js'
import { avatarsRouter } from './modules/profiles/avatars.routes.js'
import { quizAttemptsRouter, quizzesRouter } from './modules/quizzes/quizzes.routes.js'
import { portfolioRouter, publicPortfoliosRouter } from './modules/portfolio/portfolio.routes.js'
import { myProjectsRouter, projectImagesRouter, projectsRouter, submissionsRouter } from './modules/projects/projects.routes.js'
import { profileRouter } from './modules/profiles/profile.routes.js'
import { bookmarksRouter, resourcesRouter } from './modules/resources/resources.routes.js'
import { communityAdminRouter, communityRouter } from './modules/community/community.routes.js'
import { registerNotificationListeners } from './modules/notifications/listeners.js'
import { jobsRouter, notificationsRouter } from './modules/notifications/notifications.routes.js'
import { partnersRouter } from './modules/partners/partners.routes.js'

export function createApp() {
  const app = express()
  registerNotificationListeners()

  app.disable('x-powered-by')
  if (env.trustProxy > 0) app.set('trust proxy', env.trustProxy)

  // Uploaded images may be shown by the frontend on a sibling subdomain.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }))
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || env.allowedOrigins.includes(origin)),
      credentials: true,
    }),
  )
  // A full roadmap or quiz can exceed the general limit; only staff routes accept up to 256 KB.
  // The first parser to read a body wins, so this must come before the general one.
  app.use('/api/admin', express.json({ limit: '256kb' }))
  app.use(express.json({ limit: '20kb' }))
  app.use(cookieParser())

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, { index: false, dotfiles: 'deny', fallthrough: false, maxAge: '7d', immutable: true }),
  )

  const api = express.Router()
  api.use(requireTrustedOrigin)
  // API responses depend on the session cookie; never let a shared cache keep them.
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  /** For uptime checks: 200 when the API can reach the database, 503 when it cannot. Reveals nothing else. */
  api.get('/health', async (_req, res) => {
    // A real round trip, not the connection flag: a warm serverless instance
    // can be briefly reconnecting while queries still succeed by waiting.
    let database = false
    const db = mongoose.connection.db
    if (db) {
      let timer: NodeJS.Timeout | undefined
      try {
        await Promise.race([
          db.admin().ping(),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('timeout')), 5000)
          }),
        ])
        database = true
      } catch {
        database = false
      } finally {
        clearTimeout(timer)
      }
    }
    res.status(database ? 200 : 503).json({ status: database ? 'ok' : 'degraded', database: database ? 'up' : 'down' })
  })
  /** Site-wide notices and the community rules, for every visitor. */
  api.get('/platform', async (_req, res) => {
    res.json(await publicPlatformInfo())
  })
  api.use('/auth', authRouter)
  api.use('/avatars', avatarsRouter)
  api.use('/profile', profileRouter)
  api.use('/dashboard', dashboardRouter)
  api.use('/learning', learningRouter)
  api.use('/careers', careersRouter)
  api.use('/roadmaps', roadmapsRouter)
  api.use('/progress', progressRouter)
  api.use('/resources', resourcesRouter)
  api.use('/bookmarks', bookmarksRouter)
  api.use('/courses', coursesRouter)
  api.use('/enrollments', enrollmentsRouter)
  api.use('/quizzes', quizzesRouter)
  api.use('/quiz-attempts', quizAttemptsRouter)
  api.use('/projects', projectsRouter)
  api.use('/my-projects', myProjectsRouter)
  api.use('/submissions', submissionsRouter)
  api.use('/project-images', projectImagesRouter)
  api.use('/portfolio', portfolioRouter)
  api.use('/portfolios', publicPortfoliosRouter)
  api.use('/discovery', discoveryRouter)
  api.use('/assistant', assistantRouter)
  api.use('/ai', aiRouter)
  api.use('/practice', practiceRouter)
  api.use('/community', communityRouter)
  api.use('/admin/community', communityAdminRouter)
  api.use('/admin', adminApi)
  api.use('/account', accountRouter)
  api.use('/notifications', notificationsRouter)
  api.use('/partners', partnersRouter)
  api.use('/jobs', jobsRouter)
  api.use(notFoundHandler)

  app.use('/api', api)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
