/**
 * Practical project management. Seeded projects become admin-managed once
 * edited here. Learner progress refers to tasks by key and only counts tasks
 * that still exist, so removing a task never corrupts progress; it simply
 * stops counting.
 */
import { type Request, type Response, Router } from 'express'
import type { Types } from 'mongoose'
import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { projectLevels } from '../../content/projects/types.js'
import { AppError, validationError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { requirePermission } from '../../middleware/auth.js'
import { ProjectModel, type ProjectRecord, taskKeysOf } from '../projects/project.model.js'
import { projectNotFound } from '../projects/projects.service.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { publicationStatuses, ResourceModel } from '../resources/resource.model.js'
import { keySchema } from '../resources/resources.schemas.js'
import { auditContentChanges } from './auditContent.js'
import { isAuthored, roadmapIndex } from './topics.js'

export const projectsAdminRouter = Router()
projectsAdminRouter.use(requirePermission('content.manage'), auditContentChanges)

const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const list = (max: number, each = 300) => z.array(text(1, each)).max(max)

const milestoneSchema = z
  .object({
    key: keySchema,
    title: text(2, 160),
    summary: text(5, 400),
    guidance: list(10),
    tasks: z.array(z.object({ key: keySchema, title: text(2, 200), detail: text(1, 400).nullable().default(null) }).strict()).min(1).max(20),
  })
  .strict()

const fields = {
  title: text(3, 160),
  summary: text(10, 240),
  overview: text(20, 2000),
  problem: text(10, 1000),
  career: z.enum(careerPathSlugs),
  difficulty: z.enum(projectLevels),
  hours: z.number().int().min(1).max(500),
  skills: list(20, 80),
  technologies: list(20, 60),
  objectives: list(15),
  features: list(20),
  technicalRequirements: list(20),
  stack: list(20, 80),
  deliverables: list(15),
  acceptanceCriteria: list(20),
  prerequisites: list(15),
  stages: z.array(z.object({ career: z.enum(careerPathSlugs), stageKey: keySchema }).strict()).max(10),
  topics: z.array(z.object({ career: z.enum(careerPathSlugs), topicKey: keySchema }).strict()).max(30),
  resources: z.array(keySchema).max(30),
  milestones: z.array(milestoneSchema).max(15),
  status: z.enum(publicationStatuses),
}
const createSchema = z.object({ ...fields, slug: keySchema, status: fields.status.default('draft') }).strict()
const patchSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' })

type Input = Partial<z.infer<typeof createSchema>>

async function prepare(input: Input) {
  const out: Record<string, unknown> = {}
  const index = await roadmapIndex()
  if (input.milestones) {
    const mKeys = input.milestones.map((m) => m.key)
    const tKeys = input.milestones.flatMap((m) => m.tasks.map((t) => t.key))
    if (new Set(mKeys).size !== mKeys.length) throw validationError({ milestones: 'Milestone keys must be unique.' })
    if (new Set(tKeys).size !== tKeys.length) throw validationError({ milestones: 'Task keys must be unique within the project.' })
    out.taskCount = tKeys.length
  }
  if (input.stages) {
    const bad = input.stages.filter((s) => !index.stages.has(`${s.career}/${s.stageKey}`))
    if (bad.length) throw validationError({ stages: `Unknown roadmap stage: ${bad.map((s) => `${s.career}/${s.stageKey}`).join(', ')}` })
    out.stages = input.stages.map((s) => ({ ...s, title: index.stages.get(`${s.career}/${s.stageKey}`)! }))
  }
  if (input.topics) {
    const bad = input.topics.filter((t) => !index.topics.has(`${t.career}/${t.topicKey}`))
    if (bad.length) throw validationError({ topics: `Unknown roadmap topic: ${bad.map((t) => `${t.career}/${t.topicKey}`).join(', ')}` })
    out.topics = input.topics.map((t) => ({ ...t, title: index.topics.get(`${t.career}/${t.topicKey}`)!.title }))
  }
  if (input.resources?.length) {
    const found = new Set((await ResourceModel.find({ slug: { $in: input.resources } }, { slug: 1 }).lean()).map((r) => r.slug))
    const missing = input.resources.filter((s) => !found.has(s))
    if (missing.length) throw validationError({ resources: `Unknown resource: ${missing.join(', ')}` })
  }
  return out
}

const searchTextOf = (p: Pick<ProjectRecord, 'title' | 'summary' | 'technologies' | 'skills'>) => [p.title, p.summary, ...p.technologies, ...p.skills].join(' ').toLowerCase()

function serialize(p: ProjectRecord, learners: number) {
  const { _id, contentHash, searchText, __v, ...rest } = p as ProjectRecord & { __v?: number }
  void _id
  void contentHash
  void searchText
  void __v
  return { ...rest, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), learners }
}

async function find(req: Request) {
  const slug = keySchema.safeParse(req.params.slug)
  if (!slug.success) throw projectNotFound()
  const project = await ProjectModel.findOne({ slug: slug.data })
  if (!project) throw projectNotFound()
  return project
}

const learnersOf = (project: { _id: Types.ObjectId }) => UserProjectModel.countDocuments({ project: project._id })

projectsAdminRouter.get('/', async (_req: Request, res: Response) => {
  const [projects, learners] = await Promise.all([
    ProjectModel.find({}, { slug: 1, title: 1, career: 1, difficulty: 1, hours: 1, status: 1, managedBy: 1, taskCount: 1, updatedAt: 1, order: 1 }).sort({ order: 1, _id: 1 }).lean(),
    UserProjectModel.aggregate<{ _id: unknown; n: number }>([{ $group: { _id: '$project', n: { $sum: 1 } } }]),
  ])
  const count = new Map(learners.map((l) => [String(l._id), l.n]))
  res.json({
    items: projects.map((p) => ({
      slug: p.slug,
      title: p.title,
      career: p.career,
      difficulty: p.difficulty,
      hours: p.hours,
      status: p.status,
      managedBy: p.managedBy,
      taskCount: p.taskCount,
      learners: count.get(String(p._id)) ?? 0,
      updatedAt: p.updatedAt.toISOString(),
    })),
  })
})

projectsAdminRouter.get('/:slug', async (req: Request, res: Response) => {
  const project = await find(req)
  res.json({ project: serialize(project.toObject() as ProjectRecord, await learnersOf(project)) })
})

projectsAdminRouter.post('/', async (req: Request, res: Response) => {
  const input = parse(createSchema, req.body)
  if (await ProjectModel.exists({ slug: input.slug })) throw new AppError(409, 'CONFLICT', 'A project with that slug already exists.')
  if (input.status === 'published' && input.milestones.length === 0) throw validationError({ milestones: 'Add milestones before publishing.' })
  const prepared = await prepare(input)
  const project = new ProjectModel({ ...input, ...prepared, managedBy: 'admin', contentHash: null, searchText: searchTextOf(input) })
  await project.save()
  res.status(201).json({ project: serialize(project.toObject() as ProjectRecord, 0) })
})

projectsAdminRouter.patch('/:slug', async (req: Request, res: Response) => {
  const patch = parse(patchSchema, req.body)
  const project = await find(req)
  const prepared = await prepare(patch)
  const before = new Set(taskKeysOf(project.toObject() as ProjectRecord))
  project.set({ ...patch, ...prepared, managedBy: 'admin' })
  if (project.status === 'published' && project.milestones.length === 0) throw validationError({ milestones: 'A published project needs milestones.' })
  project.set('searchText', searchTextOf(project.toObject() as ProjectRecord))
  await project.save()
  const after = new Set(taskKeysOf(project.toObject() as ProjectRecord))
  const removedTasks = [...before].filter((k) => !after.has(k))
  res.json({ project: serialize(project.toObject() as ProjectRecord, await learnersOf(project)), removedTasks })
})

/**
 * Publishes, unpublishes or archives a project. Learners who already have it
 * keep their progress and submission either way.
 */
projectsAdminRouter.put('/:slug/status', async (req: Request, res: Response) => {
  const { status } = parse(z.object({ status: z.enum(publicationStatuses) }).strict(), req.body)
  const project = await find(req)
  if (status === 'published' && project.milestones.length === 0) throw validationError({ status: 'Add milestones before publishing.' })
  project.set({ status, managedBy: 'admin' })
  await project.save()
  res.json({ project: serialize(project.toObject() as ProjectRecord, await learnersOf(project)) })
})

/** Seeded projects and projects learners have started are archived; others are deleted. */
projectsAdminRouter.delete('/:slug', async (req: Request, res: Response) => {
  const project = await find(req)
  if (project.managedBy === 'seed' || isAuthored('project', project.slug) || (await learnersOf(project)) > 0) {
    project.set({ status: 'archived', managedBy: 'admin' })
    await project.save()
    res.json({ deleted: false, archived: true })
    return
  }
  await project.deleteOne()
  res.json({ deleted: true, archived: false })
})
