import { env } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'
import { createApp } from './app.js'
import { emailDeliveryEnabled } from './lib/mailer.js'
import { sweepReminders } from './modules/notifications/reminders.js'
import { logSyncReport, syncCatalog } from './modules/careers/catalog.sync.js'
import { logCourseSync, syncCourses } from './modules/courses/course.sync.js'
import { logProjectSync, syncProjects } from './modules/projects/project.sync.js'
import { logQuizSync, syncQuizzes } from './modules/quizzes/quiz.sync.js'
import { logResourceSync, syncResources } from './modules/resources/resource.sync.js'

async function main() {
  const app = createApp()

  try {
    await connectDatabase()
  } catch (error) {
    console.error('Could not connect to MongoDB. Check MONGODB_URI in your .env file and that MongoDB is running.')
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }

  // Keep the career catalogue in MongoDB in step with src/content. A refused or
  // failed sync keeps the previous content serving and is reported loudly.
  try {
    logSyncReport(await syncCatalog())
  } catch (error) {
    console.error('Career content was not synced:', error instanceof Error ? error.message : error)
  }
  // Learning resources and courses link to roadmap topics, so they sync after the catalogue.
  try {
    logResourceSync(await syncResources())
    logCourseSync(await syncCourses())
  } catch (error) {
    console.error('Learning content was not synced:', error instanceof Error ? error.message : error)
  }
  try {
    logQuizSync(await syncQuizzes())
  } catch (error) {
    console.error('Quizzes were not synced:', error instanceof Error ? error.message : error)
  }
  try {
    logProjectSync(await syncProjects())
  } catch (error) {
    console.error('Projects were not synced:', error instanceof Error ? error.message : error)
  }

  const server = app.listen(env.port, () => {
    console.info(`CAIRN API listening on http://localhost:${env.port} (${env.nodeEnv})`)
    if (!emailDeliveryEnabled) {
      console.warn('SMTP is not configured: password reset emails will not be sent. See .env.example.')
    }
  })

  // On a long-running server, reminders can also be swept in-process. Serverless
  // deployments use the /api/jobs/reminders endpoint with a scheduler instead.
  const sweep =
    env.reminderSweepMinutes > 0
      ? setInterval(() => {
          sweepReminders().catch((error: unknown) => console.error('[reminders] sweep failed:', error instanceof Error ? error.message : error))
        }, env.reminderSweepMinutes * 60_000)
      : null

  const shutdown = () => {
    if (sweep) clearInterval(sweep)
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0))
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

void main()
