import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { requireTrustedOrigin } from './middleware/security.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { adminRouter } from './modules/admin/admin.routes.js'
import { aiRouter, assistantRouter } from './modules/assistant/assistant.routes.js'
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
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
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
  api.use('/community', communityRouter)
  api.use('/admin/community', communityAdminRouter)
  api.use('/admin', adminRouter)
  api.use('/notifications', notificationsRouter)
  api.use('/partners', partnersRouter)
  api.use('/jobs', jobsRouter)
  api.use(notFoundHandler)

  app.use('/api', api)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
