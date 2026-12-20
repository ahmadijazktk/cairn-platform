/**
 * Validates the career, roadmap, resource, course, quiz and project content in src/content and writes it to
 * MongoDB. The API also does this on start-up; run it directly to check content
 * after editing it, or to seed a database without starting the server.
 *
 *   npm run seed            (development, from TypeScript)
 *   npm run seed:prod       (after npm run build)
 */
// Loading the app registers every model, so the index sync below covers all collections.
import '../app.js'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { logSyncReport, syncCatalog } from '../modules/careers/catalog.sync.js'
import { logCourseSync, syncCourses } from '../modules/courses/course.sync.js'
import { logProjectSync, syncProjects } from '../modules/projects/project.sync.js'
import { logQuizSync, syncQuizzes } from '../modules/quizzes/quiz.sync.js'
import { logResourceSync, syncResources } from '../modules/resources/resource.sync.js'

try {
  await connectDatabase()
  const report = await syncCatalog()
  logSyncReport(report)
  console.info(
    `Careers: ${report.created.length} created, ${report.updated.length} updated, ` +
      `${report.unchanged.length} unchanged, ${report.blocked.length} blocked.`,
  )
  logResourceSync(await syncResources())
  logCourseSync(await syncCourses())
  const quizzes = await syncQuizzes()
  logQuizSync(quizzes)
  console.info(`Quizzes: ${quizzes.created} created, ${quizzes.updated} updated, ${quizzes.unchanged} unchanged.`)
  const projects = await syncProjects()
  logProjectSync(projects)
  console.info(`Projects: ${projects.created} created, ${projects.updated} updated, ${projects.unchanged} unchanged.`)
  process.exitCode = report.blocked.length ? 1 : 0
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
