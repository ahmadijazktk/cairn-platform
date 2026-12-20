/**
 * Content management for administrators: resources, courses, modules,
 * lessons, and project publication. Every route requires a signed-in user with the admin role; the
 * admin dashboard (a later phase) will be built on these endpoints.
 *
 * Records created or edited here become `managedBy: 'admin'`, so the content
 * seed never overwrites them.
 */
import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { careerContent } from '../../content/index.js'
import { topicIndex } from '../../content/learning/validateLearning.js'
import { AppError, validationError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { requireAuth, requireRole } from '../../middleware/auth.js'
import { type CourseRecord, CourseModel } from '../courses/course.model.js'
import { courseNotFound, serializeCourseDetail } from '../courses/courses.service.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import { BookmarkModel } from '../resources/bookmark.model.js'
import { checkLink } from '../resources/linkCheck.js'
import { AIUsageModel } from '../ai/aiUsage.model.js'
import { aiConfig, aiConfigProblem, aiLimits } from '../ai/config.js'
import { type ResourceRecord, publicationStatuses, ResourceModel } from '../resources/resource.model.js'
import { uncheckedVerification } from '../resources/resource.sync.js'
import {
  courseInputSchema,
  coursePatchSchema,
  keySchema,
  lessonCreateSchema,
  lessonPatchSchema,
  moduleCreateSchema,
  modulePatchSchema,
  resourceInputSchema,
  resourcePatchSchema,
  statusSchema,
  verifyBatchSchema,
} from '../resources/resources.schemas.js'
import { resourceNotFound, serializeResource } from '../resources/resources.service.js'
import { type ProjectRecord, ProjectModel } from '../projects/project.model.js'
import { projectNotFound, serializeProjectSummary } from '../projects/projects.service.js'

export const adminRouter = Router()
adminRouter.use(requireAuth, requireRole('admin'))

const conflict = (message: string) => new AppError(409, 'CONFLICT', message)
const param = (value: unknown, notFound: () => AppError) => {
  const result = keySchema.safeParse(value)
  if (!result.success) throw notFound()
  return result.data
}

const knownTopics = topicIndex(careerContent)
function assertTopicsExist(topics: Array<{ career: string; topicKey: string }>, field = 'topics') {
  const unknown = topics.filter((t) => !knownTopics.has(`${t.career}/${t.topicKey}`))
  if (unknown.length)
    throw validationError({ [field]: `Unknown roadmap topic: ${unknown.map((t) => `${t.career}/${t.topicKey}`).join(', ')}` })
}

const adminListQuery = z.object({
  status: z.enum(publicationStatuses).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
})

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* ------------------------------------------------------------ Resources */

function serializeAdminResource(r: ResourceRecord) {
  return {
    ...serializeResource(r),
    status: r.status,
    managedBy: r.managedBy,
    topics: r.topics.map((t) => ({ career: t.career, topicKey: t.topicKey })),
    verification: {
      status: r.verification?.status ?? 'unchecked',
      httpStatus: r.verification?.httpStatus ?? null,
      finalUrl: r.verification?.finalUrl ?? null,
      note: r.verification?.note ?? null,
      checkedAt: r.verification?.checkedAt?.toISOString() ?? null,
    },
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

async function findResource(slug: string) {
  const resource = await ResourceModel.findOne({ slug })
  if (!resource) throw resourceNotFound()
  return resource
}

adminRouter.get('/resources', async (req: Request, res: Response) => {
  const { status, q, page, pageSize } = parse(adminListQuery, req.query)
  const query: Record<string, unknown> = {}
  if (status) query.status = status
  if (q) query.searchText = { $regex: escapeRegex(q.toLowerCase()) }
  const [items, total] = await Promise.all([
    ResourceModel.find(query).sort({ order: 1, _id: 1 }).skip((page - 1) * pageSize).limit(pageSize).lean<ResourceRecord[]>(),
    ResourceModel.countDocuments(query),
  ])
  res.json({ items: items.map(serializeAdminResource), page, pageSize, total })
})

adminRouter.get('/resources/:slug', async (req: Request, res: Response) => {
  const resource = await findResource(param(req.params.slug, resourceNotFound))
  res.json({ resource: serializeAdminResource(resource.toObject() as ResourceRecord) })
})

adminRouter.post('/resources', async (req: Request, res: Response) => {
  const input = parse(resourceInputSchema, req.body)
  assertTopicsExist(input.topics)
  if (await ResourceModel.exists({ slug: input.slug })) throw conflict('A resource with that slug already exists.')
  const created = await ResourceModel.create({
    ...input,
    imageUrl: input.imageUrl ?? null,
    duration: input.duration ?? null,
    managedBy: 'admin',
  })
  res.status(201).json({ resource: serializeAdminResource(created.toObject() as ResourceRecord) })
})

adminRouter.patch('/resources/:slug', async (req: Request, res: Response) => {
  const patch = parse(resourcePatchSchema, req.body)
  if (patch.topics) assertTopicsExist(patch.topics)
  const resource = await findResource(param(req.params.slug, resourceNotFound))
  const urlChanged = patch.url !== undefined && patch.url !== resource.url
  resource.set({ ...patch, managedBy: 'admin' })
  if (urlChanged) resource.set('verification', uncheckedVerification())
  await resource.save()
  res.json({ resource: serializeAdminResource(resource.toObject() as ResourceRecord) })
})

adminRouter.put('/resources/:slug/status', async (req: Request, res: Response) => {
  const { status } = parse(statusSchema, req.body)
  const resource = await findResource(param(req.params.slug, resourceNotFound))
  resource.set({ status, managedBy: 'admin' })
  await resource.save()
  res.json({ resource: serializeAdminResource(resource.toObject() as ResourceRecord) })
})

/**
 * Admin-created resources are deleted with their bookmarks. Seeded resources
 * are archived and handed to the admin instead, so the next seed run does not
 * bring them back; remove them from src/content to drop them for good.
 */
adminRouter.delete('/resources/:slug', async (req: Request, res: Response) => {
  const resource = await findResource(param(req.params.slug, resourceNotFound))
  if (resource.managedBy === 'seed') {
    resource.set({ status: 'archived', managedBy: 'admin' })
    await resource.save()
    res.json({ deleted: false, archived: true })
    return
  }
  await BookmarkModel.deleteMany({ resource: resource._id })
  await resource.deleteOne()
  res.json({ deleted: true, archived: false })
})

/** Checks the link now and stores the result with its date. */
adminRouter.post('/resources/:slug/verify', async (req: Request, res: Response) => {
  const resource = await findResource(param(req.params.slug, resourceNotFound))
  const result = await checkLink(resource.url)
  await ResourceModel.updateOne({ _id: resource._id }, { $set: { verification: result } })
  res.json({ slug: resource.slug, verification: { ...result, checkedAt: result.checkedAt.toISOString() } })
})

adminRouter.post('/resources/verify', async (req: Request, res: Response) => {
  const { slugs, limit } = parse(verifyBatchSchema, req.body)
  const resources = slugs
    ? await ResourceModel.find({ slug: { $in: slugs } }, { slug: 1, url: 1 }).lean()
    : await ResourceModel.find({ status: 'published' }, { slug: 1, url: 1 })
        .sort({ 'verification.checkedAt': 1, order: 1 })
        .limit(limit)
        .lean()
  const results = []
  for (const resource of resources) {
    const result = await checkLink(resource.url)
    await ResourceModel.updateOne({ _id: resource._id }, { $set: { verification: result } })
    results.push({ slug: resource.slug, status: result.status, httpStatus: result.httpStatus, note: result.note })
  }
  res.json({ checked: results.length, results })
})

/* -------------------------------------------------------------- Courses */

function serializeAdminCourse(c: CourseRecord) {
  return { ...serializeCourseDetail(c), status: c.status, managedBy: c.managedBy, createdAt: c.createdAt.toISOString() }
}

async function findCourse(slug: string) {
  const course = await CourseModel.findOne({ slug })
  if (!course) throw courseNotFound()
  return course
}

const lessonKeysOf = (modules: Array<{ lessons: Array<{ key: string }> }>) => modules.flatMap((m) => m.lessons.map((l) => l.key))

function assertUniqueKeys(modules: Array<{ key: string; lessons: Array<{ key: string; topics?: Array<{ career: string; topicKey: string }> }> }>) {
  const moduleKeys = modules.map((m) => m.key)
  const lessonKeys = lessonKeysOf(modules)
  if (new Set(moduleKeys).size !== moduleKeys.length) throw validationError({ modules: 'Module keys must be unique.' })
  if (new Set(lessonKeys).size !== lessonKeys.length) throw validationError({ modules: 'Lesson keys must be unique within a course.' })
  for (const m of modules) for (const l of m.lessons) assertTopicsExist(l.topics ?? [], 'modules')
}

async function saveCourse(course: InstanceType<typeof CourseModel>, res: Response, status = 200) {
  course.set('managedBy', 'admin')
  await course.save()
  res.status(status).json({ course: serializeAdminCourse(course.toObject() as CourseRecord) })
}

adminRouter.get('/courses', async (req: Request, res: Response) => {
  const { status, q, page, pageSize } = parse(adminListQuery, req.query)
  const query: Record<string, unknown> = {}
  if (status) query.status = status
  if (q) query.searchText = { $regex: escapeRegex(q.toLowerCase()) }
  const [items, total] = await Promise.all([
    CourseModel.find(query).sort({ order: 1, _id: 1 }).skip((page - 1) * pageSize).limit(pageSize).lean<CourseRecord[]>(),
    CourseModel.countDocuments(query),
  ])
  res.json({ items: items.map(serializeAdminCourse), page, pageSize, total })
})

adminRouter.get('/courses/:slug', async (req: Request, res: Response) => {
  const course = await findCourse(param(req.params.slug, courseNotFound))
  res.json({ course: serializeAdminCourse(course.toObject() as CourseRecord) })
})

adminRouter.post('/courses', async (req: Request, res: Response) => {
  const input = parse(courseInputSchema, req.body)
  assertUniqueKeys(input.modules)
  if (await CourseModel.exists({ slug: input.slug })) throw conflict('A course with that slug already exists.')
  const course = new CourseModel({ ...input, imageUrl: input.imageUrl ?? null, duration: input.duration ?? null, managedBy: 'admin' })
  await saveCourse(course, res, 201)
})

adminRouter.patch('/courses/:slug', async (req: Request, res: Response) => {
  const patch = parse(coursePatchSchema, req.body)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  course.set(patch)
  await saveCourse(course, res)
})

adminRouter.put('/courses/:slug/status', async (req: Request, res: Response) => {
  const { status } = parse(statusSchema, req.body)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  course.set({ status })
  await saveCourse(course, res)
})

/** Same rule as resources: seeded courses are archived, admin-created ones deleted with their enrollments. */
adminRouter.delete('/courses/:slug', async (req: Request, res: Response) => {
  const course = await findCourse(param(req.params.slug, courseNotFound))
  if (course.managedBy === 'seed') {
    course.set({ status: 'archived', managedBy: 'admin' })
    await course.save()
    res.json({ deleted: false, archived: true })
    return
  }
  await EnrollmentModel.deleteMany({ course: course._id })
  await course.deleteOne()
  res.json({ deleted: true, archived: false })
})

adminRouter.post('/courses/:slug/modules', async (req: Request, res: Response) => {
  const input = parse(moduleCreateSchema, req.body)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const plain = course.toObject() as CourseRecord
  assertUniqueKeys([...plain.modules, input])
  course.modules.push({ ...input, summary: input.summary ?? null })
  await saveCourse(course, res, 201)
})

adminRouter.patch('/courses/:slug/modules/:moduleKey', async (req: Request, res: Response) => {
  const patch = parse(modulePatchSchema, req.body)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const target = course.modules.find((m) => m.key === req.params.moduleKey)
  if (!target) throw new AppError(404, 'MODULE_NOT_FOUND', 'That module is not part of this course.')
  target.set(patch)
  await saveCourse(course, res)
})

/** Removing a module removes its lessons; learners' completions stay stored but stop counting. */
adminRouter.delete('/courses/:slug/modules/:moduleKey', async (req: Request, res: Response) => {
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const index = course.modules.findIndex((m) => m.key === req.params.moduleKey)
  if (index < 0) throw new AppError(404, 'MODULE_NOT_FOUND', 'That module is not part of this course.')
  course.modules.splice(index, 1)
  await saveCourse(course, res)
})

adminRouter.post('/courses/:slug/modules/:moduleKey/lessons', async (req: Request, res: Response) => {
  const input = parse(lessonCreateSchema, req.body)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const target = course.modules.find((m) => m.key === req.params.moduleKey)
  if (!target) throw new AppError(404, 'MODULE_NOT_FOUND', 'That module is not part of this course.')
  const plain = course.toObject() as CourseRecord
  assertUniqueKeys([...plain.modules, { key: '__new__', lessons: [input] }])
  target.lessons.push({ ...input, summary: input.summary ?? null })
  await saveCourse(course, res, 201)
})

function findLesson(course: InstanceType<typeof CourseModel>, lessonKey: unknown) {
  for (const m of course.modules) {
    const index = m.lessons.findIndex((l) => l.key === lessonKey)
    if (index >= 0) return { module: m, index }
  }
  throw new AppError(404, 'LESSON_NOT_FOUND', 'That lesson is not part of this course.')
}

adminRouter.patch('/courses/:slug/lessons/:lessonKey', async (req: Request, res: Response) => {
  const patch = parse(lessonPatchSchema, req.body)
  if (patch.topics) assertTopicsExist(patch.topics)
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const { module, index } = findLesson(course, req.params.lessonKey)
  module.lessons[index].set(patch)
  await saveCourse(course, res)
})

adminRouter.delete('/courses/:slug/lessons/:lessonKey', async (req: Request, res: Response) => {
  const course = await findCourse(param(req.params.slug, courseNotFound))
  const { module, index } = findLesson(course, req.params.lessonKey)
  module.lessons.splice(index, 1)
  await saveCourse(course, res)
})

/* ---------- Projects: publication only. Content is authored in src/content/projects. ---------- */

adminRouter.get('/projects', async (_req: Request, res: Response) => {
  const projects = await ProjectModel.find({}).sort({ order: 1 }).lean<ProjectRecord[]>()
  res.json({ items: projects.map((p) => ({ ...serializeProjectSummary(p), managedBy: p.managedBy })) })
})

/**
 * Publishes, unpublishes or archives a project. Learners who already have it
 * keep their progress and submission either way. The project becomes
 * admin-managed so the next seed does not undo the change.
 */
adminRouter.put('/projects/:slug/status', async (req: Request, res: Response) => {
  const { status } = parse(statusSchema, req.body)
  const slug = keySchema.safeParse(req.params.slug)
  if (!slug.success) throw projectNotFound()
  const project = await ProjectModel.findOneAndUpdate({ slug: slug.data }, { $set: { status, managedBy: 'admin' } }, { new: true }).lean<ProjectRecord>()
  if (!project) throw projectNotFound()
  res.json({ project: { ...serializeProjectSummary(project), managedBy: project.managedBy } })
})

/**
 * AI usage over the last 30 days, by feature, provider and model. Token and
 * cost totals only include requests where the provider reported them.
 */
adminRouter.get('/ai/usage', async (_req: Request, res: Response) => {
  const since = new Date(Date.now() - 30 * 86_400_000)
  const rows = await AIUsageModel.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: { feature: '$feature', provider: '$provider', model: '$model' },
        requests: { $sum: 1 },
        failed: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
        users: { $addToSet: '$user' },
        inputTokens: { $sum: { $ifNull: ['$inputTokens', 0] } },
        outputTokens: { $sum: { $ifNull: ['$outputTokens', 0] } },
        withTokens: { $sum: { $cond: [{ $ne: ['$totalTokens', null] }, 1, 0] } },
        estimatedCostUsd: { $sum: { $ifNull: ['$estimatedCostUsd', 0] } },
        withCost: { $sum: { $cond: [{ $ne: ['$estimatedCostUsd', null] }, 1, 0] } },
        avgLatencyMs: { $avg: '$latencyMs' },
      },
    },
  ])
  const config = aiConfig()
  res.json({
    since: since.toISOString(),
    configured: Boolean(config),
    provider: config?.provider ?? null,
    model: config?.model ?? null,
    problem: aiConfigProblem(),
    limits: aiLimits(),
    usage: rows.map((r) => ({
      ...r._id,
      requests: r.requests,
      failed: r.failed,
      users: r.users.length,
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
      requestsWithTokenCounts: r.withTokens,
      estimatedCostUsd: r.withCost ? Math.round(r.estimatedCostUsd * 1e4) / 1e4 : null,
      requestsWithCostEstimate: r.withCost,
      avgLatencyMs: Math.round(r.avgLatencyMs),
    })),
  })
})
