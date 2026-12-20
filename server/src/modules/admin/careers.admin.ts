/**
 * Career and roadmap management. Careers are authored in src/content and
 * written to MongoDB by the catalogue sync; once an admin edits one here it
 * becomes admin-managed and the sync leaves it alone. "Revert" hands it back
 * to the authored content.
 *
 * Learner progress is stored against topic keys, so a roadmap save is refused
 * when it would drop topics learners completed, unless the key is kept as a
 * topic's former key (renamed) or listed as retired (deliberately removed).
 * Topics that resources, courses, quizzes or projects link to cannot be
 * removed until those links are changed.
 */
import { createHash } from 'node:crypto'
import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { type CareerPathSlug, careerPathSlugs, interestAreas } from '../../config/catalog.js'
import { careerContent } from '../../content/index.js'
import type { CareerContent } from '../../content/types.js'
import { validateCareer } from '../../content/validateContent.js'
import { AppError, validationError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { requirePermission } from '../../middleware/auth.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { CareerProgressModel } from '../careers/careerProgress.model.js'
import { careerNotFound, type CareerRecord, type RoadmapRecord } from '../careers/careers.service.js'
import { syncCatalog } from '../careers/catalog.sync.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { CourseModel } from '../courses/course.model.js'
import { ProjectModel } from '../projects/project.model.js'
import { QuizModel } from '../quizzes/quiz.model.js'
import { ResourceModel } from '../resources/resource.model.js'
import { auditContentChanges } from './auditContent.js'

export const careersAdminRouter = Router()
careersAdminRouter.use(requirePermission('content.manage'), auditContentChanges)

const conflict = (message: string, details?: Record<string, unknown>) => Object.assign(new AppError(409, 'CONFLICT', message), details ? { details } : {})
const slugOf = (req: Request) => {
  const r = z.enum(careerPathSlugs).safeParse(req.params.slug)
  if (!r.success) throw careerNotFound()
  return r.data
}
const key = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.').max(80)
const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const lines = (max: number, each = 300, min = 0) => z.array(text(1, each)).min(min).max(max)

const profileSchema = z
  .object({
    title: text(2, 80),
    field: z.enum(interestAreas),
    tagline: text(5, 160),
    summary: text(20, 600),
    overview: lines(8, 1200, 1),
    dayToDay: text(20, 1200),
    responsibilities: lines(20),
    skills: z.object({ core: lines(30, 80), professional: lines(30, 80) }).strict(),
    technologies: z.array(z.object({ group: text(1, 60), items: lines(30, 60, 1) }).strict()).max(15),
    prerequisites: lines(15),
    roles: z.array(z.object({ title: text(2, 80), level: z.enum(['Entry', 'Mid', 'Senior']) }).strict()).max(15),
    industries: lines(20, 80),
    goodFit: lines(15),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    duration: z.object({ label: text(2, 40), minMonths: z.number().int().min(1).max(60), maxMonths: z.number().int().min(1).max(60) }).strict(),
    related: z.array(z.enum(careerPathSlugs)).max(12),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' })

const topicSchema = z
  .object({
    key,
    title: text(2, 120),
    summary: text(10, 600),
    why: text(10, 600),
    prerequisites: z.array(key).max(10).default([]),
    concepts: lines(20, 120, 1),
    outcome: text(10, 400),
    hours: z.number().int().min(1).max(120),
    optional: z.boolean().default(false),
    formerKeys: z.array(key).max(10).default([]),
  })
  .strict()

const stageSchema = z
  .object({
    key,
    title: text(2, 120),
    level: z.enum(['foundation', 'intermediate', 'advanced']),
    description: text(10, 800),
    objectives: lines(15, 300, 1),
    skills: lines(30, 80),
    technologies: lines(30, 60),
    exercises: lines(15, 300, 1),
    outcomes: lines(15, 300, 1),
    checkpoint: text(10, 600),
    topics: z.array(topicSchema).min(1).max(40),
  })
  .strict()

const roadmapSchema = z
  .object({ stages: z.array(stageSchema).min(3).max(15), retiredTopicKeys: z.array(key).max(200).default([]) })
  .strict()

async function load(slug: CareerPathSlug) {
  const career = await CareerPathModel.findOne({ slug }).lean<CareerRecord>()
  if (!career) throw careerNotFound()
  const roadmap = await RoadmapModel.findOne({ careerPath: career._id }).lean<RoadmapRecord>()
  return { career, roadmap }
}

const profileFields = (c: CareerRecord) => ({
  slug: c.slug,
  title: c.title,
  field: c.field,
  tagline: c.tagline,
  summary: c.summary,
  overview: c.overview,
  dayToDay: c.dayToDay,
  responsibilities: c.responsibilities,
  skills: { core: c.skills?.core ?? [], professional: c.skills?.professional ?? [] },
  technologies: c.technologies.map((t) => ({ group: t.group, items: t.items })),
  prerequisites: c.prerequisites,
  roles: c.roles.map((r) => ({ title: r.title, level: r.level })),
  industries: c.industries,
  goodFit: c.goodFit,
  difficulty: c.difficulty,
  duration: { label: c.duration.label, minMonths: c.duration.minMonths, maxMonths: c.duration.maxMonths },
  related: c.related,
})

const roadmapFields = (r: RoadmapRecord) => ({
  stages: r.stages.map((s) => ({
    key: s.key,
    title: s.title,
    level: s.level,
    description: s.description,
    objectives: s.objectives,
    skills: s.skills,
    technologies: s.technologies,
    exercises: s.exercises,
    outcomes: s.outcomes,
    checkpoint: s.checkpoint,
    topics: s.topics.map((t) => ({
      key: t.key,
      title: t.title,
      summary: t.summary,
      why: t.why,
      prerequisites: t.prerequisites ?? [],
      concepts: t.concepts,
      outcome: t.outcome,
      hours: t.hours,
      optional: t.optional ?? false,
      formerKeys: t.formerKeys ?? [],
    })),
  })),
  retiredTopicKeys: r.retiredTopicKeys ?? [],
})

/** How many learners completed each topic, and which content links to it. */
async function usageOf(slug: CareerPathSlug) {
  const [completions, followers, resources, courses, quizzes, projects] = await Promise.all([
    CareerProgressModel.aggregate<{ _id: string; n: number }>([
      { $match: { careerSlug: slug } },
      { $unwind: '$completedTopics' },
      { $group: { _id: '$completedTopics.topicKey', n: { $sum: 1 } } },
    ]),
    CareerProgressModel.countDocuments({ careerSlug: slug }),
    ResourceModel.find({ 'topics.career': slug }, { slug: 1, title: 1, topics: 1 }).lean(),
    CourseModel.find({ 'modules.lessons.topics.career': slug }, { slug: 1, title: 1, 'modules.lessons.topics': 1 }).lean(),
    QuizModel.find({ 'topics.career': slug }, { slug: 1, title: 1, topics: 1 }).lean(),
    ProjectModel.find({ 'topics.career': slug }, { slug: 1, title: 1, topics: 1 }).lean(),
  ])
  const links = new Map<string, Array<{ type: string; slug: string; title: string }>>()
  const add = (topicKey: string, item: { type: string; slug: string; title: string }) => {
    const list = links.get(topicKey) ?? []
    if (!list.some((l) => l.type === item.type && l.slug === item.slug)) list.push(item)
    links.set(topicKey, list)
  }
  for (const r of resources) for (const t of r.topics) if (t.career === slug) add(t.topicKey, { type: 'resource', slug: r.slug, title: r.title })
  for (const c of courses) for (const m of c.modules) for (const l of m.lessons) for (const t of l.topics ?? []) if (t.career === slug) add(t.topicKey, { type: 'course', slug: c.slug, title: c.title })
  for (const q of quizzes) for (const t of q.topics) if (t.career === slug) add(t.topicKey, { type: 'quiz', slug: q.slug, title: q.title })
  for (const p of projects) for (const t of p.topics) if (t.career === slug) add(t.topicKey, { type: 'project', slug: p.slug, title: p.title })
  return { completions: new Map(completions.map((c) => [c._id, c.n])), followers, links }
}

careersAdminRouter.get('/', async (_req: Request, res: Response) => {
  const [careers, roadmaps, followers] = await Promise.all([
    CareerPathModel.find().sort({ order: 1 }).lean<CareerRecord[]>(),
    RoadmapModel.find({}, { careerPath: 1, version: 1, updatedAt: 1, 'stages.topics.key': 1 }).lean(),
    CareerProgressModel.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$careerSlug', n: { $sum: 1 } } }]),
  ])
  const roadmapOf = new Map(roadmaps.map((r) => [String(r.careerPath), r]))
  const followersOf = new Map(followers.map((f) => [f._id, f.n]))
  res.json({
    items: careers.map((c) => {
      const r = roadmapOf.get(String(c._id))
      return {
        slug: c.slug,
        title: c.title,
        field: c.field,
        status: c.status ?? 'published',
        managedBy: c.managedBy ?? 'seed',
        stages: r?.stages.length ?? 0,
        topics: r?.stages.reduce((n, s) => n + s.topics.length, 0) ?? 0,
        roadmapVersion: r?.version ?? null,
        learners: followersOf.get(c.slug) ?? 0,
        updatedAt: (r?.updatedAt ?? null)?.toISOString?.() ?? null,
      }
    }),
  })
})

async function detail(slug: CareerPathSlug) {
  const { career, roadmap } = await load(slug)
  const usage = await usageOf(slug)
  const rm = roadmap ? roadmapFields(roadmap) : { stages: [], retiredTopicKeys: [] }
  const warnings = validateCareer({ ...profileFields(career), roadmap: { version: roadmap?.version ?? 1, ...rm } } as CareerContent, careerPathSlugs, { durationCheck: true }).filter((p) =>
    p.includes('does not fit the stated'),
  )
  return {
    career: {
      ...profileFields(career),
      status: career.status ?? 'published',
      managedBy: career.managedBy ?? 'seed',
      hasAuthoredContent: careerContent.some((c) => c.slug === slug),
    },
    roadmap: { version: roadmap?.version ?? null, updatedAt: roadmap?.updatedAt?.toISOString() ?? null, ...rm },
    usage: {
      learners: usage.followers,
      topics: Object.fromEntries(
        rm.stages.flatMap((s) => s.topics).map((t) => [t.key, { completions: [t.key, ...t.formerKeys].reduce((n, k) => n + (usage.completions.get(k) ?? 0), 0), links: usage.links.get(t.key) ?? [] }]),
      ),
    },
    warnings: warnings.map((w) => w.replace(`${slug}: `, '')),
  }
}

careersAdminRouter.get('/:slug', async (req: Request, res: Response) => {
  res.json(await detail(slugOf(req)))
})

careersAdminRouter.patch('/:slug', async (req: Request, res: Response) => {
  const slug = slugOf(req)
  const patch = parse(profileSchema, req.body)
  if (patch.related?.includes(slug)) throw validationError({ related: 'A career cannot be related to itself.' })
  const { career } = await load(slug)
  const duration = patch.duration ?? career.duration
  if (duration.minMonths > duration.maxMonths) throw validationError({ duration: 'The minimum cannot be more than the maximum.' })
  await CareerPathModel.updateOne({ slug }, { $set: { ...patch, managedBy: 'admin' } }, { runValidators: true })
  res.json(await detail(slug))
})

careersAdminRouter.put('/:slug/status', async (req: Request, res: Response) => {
  const slug = slugOf(req)
  const { status } = parse(z.object({ status: z.enum(['published', 'draft']) }).strict(), req.body)
  await load(slug)
  await CareerPathModel.updateOne({ slug }, { $set: { status, managedBy: 'admin' } })
  res.json(await detail(slug))
})

careersAdminRouter.put('/:slug/roadmap', async (req: Request, res: Response) => {
  const slug = slugOf(req)
  const input = parse(roadmapSchema, req.body)
  const { career, roadmap } = await load(slug)

  const candidate = { ...profileFields(career), roadmap: { version: (roadmap?.version ?? 0) + 1, ...input } } as CareerContent
  const problems = validateCareer(candidate, careerPathSlugs, { durationCheck: false })
  if (problems.length) throw validationError({ roadmap: problems.map((p) => p.replace(`${slug}: `, '')).join('; ') }, 'The roadmap has problems to fix before it can be saved.')

  const current = new Set(input.stages.flatMap((s) => s.topics.map((t) => t.key)))
  const carried = new Set([...current, ...input.stages.flatMap((s) => s.topics.flatMap((t) => t.formerKeys))])
  const retired = new Set(input.retiredTopicKeys)
  const previous = roadmap ? roadmap.stages.flatMap((s) => s.topics.map((t) => t.key)) : []
  const dropped = previous.filter((k) => !carried.has(k) && !retired.has(k))
  if (dropped.length) {
    const affected = await CareerProgressModel.countDocuments({ careerSlug: slug, 'completedTopics.topicKey': { $in: dropped } })
    if (affected)
      throw conflict(
        `${affected} learner(s) completed topics this change removes (${dropped.join(', ')}). Keep the key as a topic's former key if it was renamed, or add it to the retired keys if it is removed on purpose.`,
      )
  }
  // Content links use the current key, so a renamed or removed topic must not leave them pointing nowhere.
  const usage = await usageOf(slug)
  const orphaned = previous.filter((k) => !current.has(k) && usage.links.get(k)?.length)
  if (orphaned.length) {
    const list = orphaned.map((k) => `${k} (${usage.links.get(k)!.map((l) => `${l.type} ${l.slug}`).join(', ')})`).join('; ')
    throw conflict(`Content still links to topics this change removes or renames: ${list}. Update those links first.`)
  }

  const payload = { stages: input.stages, retiredTopicKeys: input.retiredTopicKeys, version: (roadmap?.version ?? 0) + 1 }
  const contentHash = `admin:${createHash('sha256').update(JSON.stringify(payload)).digest('hex')}`
  await RoadmapModel.updateOne({ careerPath: career._id }, { $set: { ...payload, contentHash } }, { upsert: true, runValidators: true })
  await CareerPathModel.updateOne({ slug }, { $set: { managedBy: 'admin' } })
  res.json(await detail(slug))
})

/** Hands the career back to the authored content in src/content and syncs it now. */
careersAdminRouter.post('/:slug/revert', async (req: Request, res: Response) => {
  const slug = slugOf(req)
  const { career } = await load(slug)
  if (!careerContent.some((c) => c.slug === slug)) throw conflict('This career has no authored content to revert to.')
  const status = career.status ?? 'published'
  await CareerPathModel.updateOne({ slug }, { $set: { managedBy: 'seed' } })
  // Clear the stored hash so the sync rewrites the profile even when only profile fields were edited.
  const previousHash = (await RoadmapModel.findOne({ careerPath: career._id }, { contentHash: 1 }).lean())?.contentHash
  await RoadmapModel.updateOne({ careerPath: career._id }, { $set: { contentHash: 'revert-pending' } })
  const report = await syncCatalog()
  const blocked = report.blocked.find((b) => b.slug === slug)
  if (blocked) {
    await CareerPathModel.updateOne({ slug }, { $set: { managedBy: 'admin' } })
    if (previousHash) await RoadmapModel.updateOne({ careerPath: career._id }, { $set: { contentHash: previousHash } })
    throw conflict(`The authored content was not restored. ${blocked.reason}`)
  }
  // The sync rewrites the profile but leaves publication as the admin set it.
  await CareerPathModel.updateOne({ slug }, { $set: { status } })
  res.json(await detail(slug))
})
