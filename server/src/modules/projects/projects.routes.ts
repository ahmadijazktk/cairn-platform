import { type Request, type Response, Router } from 'express'
import multer from 'multer'
import { careerPathSlugs } from '../../config/catalog.js'
import { AppError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { getAuth, optionalAuth, requireAuth } from '../../middleware/auth.js'
import { trackLearning } from '../learning/tracking.service.js'
import { imageUploadLimiter, projectWriteLimiter } from '../../middleware/rateLimits.js'
import { keySchema } from '../resources/resources.schemas.js'
import { loadVisibleImage, MAX_PROJECT_IMAGE_BYTES, saveProjectImage } from './projectImages.js'
import { projectQuerySchema, statusSchema, submissionSchema, workspaceSchema } from './projects.schemas.js'
import {
  addToWorkspace,
  getProjectDetail,
  listMyProjects,
  listProjects,
  projectNotFound,
  removeFromWorkspace,
  roadmapProjects,
  setStatus,
  setTask,
} from './projects.service.js'
import { getMySubmission, listMySubmissions, saveSubmission } from './submissions.service.js'

const slugParam = (value: unknown) => {
  const result = keySchema.safeParse(value)
  if (!result.success) throw projectNotFound()
  return result.data
}
const userId = (req: Request) => getAuth(req).user._id
const viewerId = (req: Request) => req.auth?.user._id ?? null

/** The project library is public; signed-in users also see their own status. */
export const projectsRouter = Router()
projectsRouter.use(optionalAuth)

projectsRouter.get('/', async (req: Request, res: Response) => {
  const { page, pageSize, ...filters } = parse(projectQuerySchema, req.query)
  res.json(await listProjects(viewerId(req), filters, page, pageSize))
})

projectsRouter.get('/roadmap/:career', async (req: Request, res: Response) => {
  const career = careerPathSlugs.find((slug) => slug === req.params.career)
  if (!career) throw projectNotFound()
  res.json(await roadmapProjects(viewerId(req), career))
})

projectsRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json(await getProjectDetail(viewerId(req), slugParam(req.params.slug)))
})

projectsRouter.post('/:slug/workspace', requireAuth, projectWriteLimiter, async (req: Request, res: Response) => {
  const { start } = parse(workspaceSchema, req.body)
  const result = await addToWorkspace(userId(req), slugParam(req.params.slug), start)
  res.status(result.created ? 201 : 200).json({ mine: result.mine })
})

/** The signed-in learner's own projects. Anything else answers 404. */
export const myProjectsRouter = Router()
myProjectsRouter.use(requireAuth)

myProjectsRouter.get('/', async (req: Request, res: Response) => {
  res.json({ projects: await listMyProjects(userId(req)) })
})

myProjectsRouter.patch('/:slug/status', projectWriteLimiter, async (req: Request, res: Response) => {
  const { status } = parse(statusSchema, req.body)
  const mine = await setStatus(userId(req), slugParam(req.params.slug), status)
  await trackLearning(getAuth(req).user)
  res.json({ mine })
})

myProjectsRouter.put('/:slug/tasks/:taskKey', projectWriteLimiter, async (req: Request, res: Response) => {
  const mine = await setTask(userId(req), slugParam(req.params.slug), slugParam(req.params.taskKey), true)
  await trackLearning(getAuth(req).user)
  res.json({ mine })
})

myProjectsRouter.delete('/:slug/tasks/:taskKey', projectWriteLimiter, async (req: Request, res: Response) => {
  const mine = await setTask(userId(req), slugParam(req.params.slug), slugParam(req.params.taskKey), false)
  await trackLearning(getAuth(req).user)
  res.json({ mine })
})

myProjectsRouter.delete('/:slug', projectWriteLimiter, async (req: Request, res: Response) => {
  await removeFromWorkspace(userId(req), slugParam(req.params.slug))
  res.status(204).end()
})

myProjectsRouter.get('/:slug/submission', async (req: Request, res: Response) => {
  res.json({ submission: await getMySubmission(userId(req), slugParam(req.params.slug)) })
})

myProjectsRouter.put('/:slug/submission', projectWriteLimiter, async (req: Request, res: Response) => {
  const input = parse(submissionSchema, req.body)
  const result = await saveSubmission(userId(req), slugParam(req.params.slug), input)
  await trackLearning(getAuth(req).user)
  res.status(result.created ? 201 : 200).json({ submission: result.submission })
})

export const submissionsRouter = Router()
submissionsRouter.use(requireAuth)
submissionsRouter.get('/', async (req: Request, res: Response) => {
  res.json({ submissions: await listMySubmissions(userId(req)) })
})

/** Screenshots for submissions and portfolio entries. */
const imageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PROJECT_IMAGE_BYTES, files: 1, fields: 0 } }).single('image')

export const projectImagesRouter = Router()

projectImagesRouter.post('/', requireAuth, imageUploadLimiter, imageUpload, async (req: Request, res: Response) => {
  if (!req.file) throw new AppError(400, 'VALIDATION_ERROR', 'Choose an image to upload.', { image: 'Choose an image to upload.' })
  res.status(201).json({ image: await saveProjectImage(userId(req), req.file.buffer) })
})

projectImagesRouter.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  const found = await loadVisibleImage(String(req.params.id), viewerId(req))
  if (!found) throw new AppError(404, 'NOT_FOUND', 'That image does not exist.')
  res.set({
    'Content-Type': found.image.contentType,
    // Visibility can change at any moment: browsers must revalidate every time (cheap, thanks to the
    // ETag) so a screenshot stops showing as soon as its portfolio or entry is made private.
    'Cache-Control': 'private, no-cache',
    'Content-Security-Policy': "default-src 'none'",
    'X-Content-Type-Options': 'nosniff',
  })
  res.send(Buffer.from(found.image.data.buffer))
})
