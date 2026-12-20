import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { trackLearning } from '../learning/tracking.service.js'
import { courseQuerySchema, keySchema } from '../resources/resources.schemas.js'
import {
  completeLesson,
  courseNotFound,
  enroll,
  getCourse,
  getCourseProgress,
  listCourses,
  listEnrollments,
  serializeCourseDetail,
  uncompleteLesson,
  unenroll,
} from './courses.service.js'

const keyParam = (value: unknown) => {
  const result = keySchema.safeParse(value)
  if (!result.success) throw courseNotFound()
  return result.data
}

/** Course catalogue (public) and the signed-in learner's enrollment in each course. */
export const coursesRouter = Router()

coursesRouter.get('/', async (req: Request, res: Response) => {
  const { page, pageSize, ...filters } = parse(courseQuerySchema, req.query)
  res.json(await listCourses(filters, page, pageSize))
})

coursesRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json({ course: serializeCourseDetail(await getCourse(keyParam(req.params.slug))) })
})

/* Progress routes act only on the signed-in user's own enrollment. */
coursesRouter.get('/:slug/progress', requireAuth, async (req: Request, res: Response) => {
  res.json({ progress: await getCourseProgress(getAuth(req).user._id, keyParam(req.params.slug)) })
})

coursesRouter.put('/:slug/enrollment', requireAuth, async (req: Request, res: Response) => {
  res.json({ progress: await enroll(getAuth(req).user._id, keyParam(req.params.slug)) })
})

coursesRouter.delete('/:slug/enrollment', requireAuth, async (req: Request, res: Response) => {
  const progress = await unenroll(getAuth(req).user._id, keyParam(req.params.slug))
  await trackLearning(getAuth(req).user)
  res.json({ progress })
})

coursesRouter.put('/:slug/lessons/:lessonKey/completion', requireAuth, async (req: Request, res: Response) => {
  const progress = await completeLesson(getAuth(req).user._id, keyParam(req.params.slug), keyParam(req.params.lessonKey))
  await trackLearning(getAuth(req).user)
  res.json({ progress })
})

coursesRouter.delete('/:slug/lessons/:lessonKey/completion', requireAuth, async (req: Request, res: Response) => {
  const progress = await uncompleteLesson(getAuth(req).user._id, keyParam(req.params.slug), keyParam(req.params.lessonKey))
  await trackLearning(getAuth(req).user)
  res.json({ progress })
})

export const enrollmentsRouter = Router()
enrollmentsRouter.use(requireAuth)

enrollmentsRouter.get('/', async (req: Request, res: Response) => {
  res.json({ enrollments: await listEnrollments(getAuth(req).user._id) })
})
