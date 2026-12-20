import { type Request, type Response, Router } from 'express'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { careerNotFound } from '../careers/careers.service.js'
import { slugSchema, topicKeySchema } from '../careers/careers.schemas.js'
import { coursesForRoadmap } from '../courses/courses.service.js'
import { keySchema, resourceQuerySchema } from './resources.schemas.js'
import {
  bookmarkedSlugs,
  bookmarkResource,
  getResource,
  listBookmarks,
  listResources,
  removeBookmark,
  resourceNotFound,
  resourcesForRoadmap,
  resourcesForTopic,
  serializeResource,
} from './resources.service.js'

const careerParam = (value: unknown) => {
  const result = slugSchema.safeParse(value)
  if (!result.success) throw careerNotFound()
  return result.data
}
const resourceParam = (value: unknown) => {
  const result = keySchema.safeParse(value)
  if (!result.success) throw resourceNotFound()
  return result.data
}

/** The public resource library. Only published resources are ever returned. */
export const resourcesRouter = Router()

resourcesRouter.get('/', async (req: Request, res: Response) => {
  const { sort, page, pageSize, ...filters } = parse(resourceQuerySchema, req.query)
  res.json(await listResources(filters, sort, page, pageSize))
})

/** Recommended resources for every topic of a roadmap, plus course lessons that cover each topic. */
resourcesRouter.get('/roadmap/:career', async (req: Request, res: Response) => {
  const career = careerParam(req.params.career)
  const [topics, courses] = await Promise.all([resourcesForRoadmap(career), coursesForRoadmap(career)])
  res.json({ topics, courses })
})

resourcesRouter.get('/topic/:career/:topicKey', async (req: Request, res: Response) => {
  const career = careerParam(req.params.career)
  const topic = topicKeySchema.safeParse(req.params.topicKey)
  if (!topic.success) throw resourceNotFound()
  res.json({ resources: await resourcesForTopic(career, topic.data) })
})

resourcesRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json({ resource: serializeResource(await getResource(resourceParam(req.params.slug))) })
})

/*
 * Bookmarks belong to the signed-in user. No route takes a user id, so nobody
 * can read or change another learner's saved resources.
 */
export const bookmarksRouter = Router()
bookmarksRouter.use(requireAuth)

bookmarksRouter.get('/', async (req: Request, res: Response) => {
  res.json({ bookmarks: await listBookmarks(getAuth(req).user._id) })
})

bookmarksRouter.get('/slugs', async (req: Request, res: Response) => {
  res.json({ slugs: await bookmarkedSlugs(getAuth(req).user._id) })
})

bookmarksRouter.put('/:slug', async (req: Request, res: Response) => {
  const slug = resourceParam(req.params.slug)
  await bookmarkResource(getAuth(req).user._id, slug)
  res.json({ saved: true, slug })
})

bookmarksRouter.delete('/:slug', async (req: Request, res: Response) => {
  const slug = resourceParam(req.params.slug)
  await removeBookmark(getAuth(req).user._id, slug)
  res.json({ saved: false, slug })
})
