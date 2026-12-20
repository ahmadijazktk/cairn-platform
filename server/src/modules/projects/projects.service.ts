import type { Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import type { ProjectLevel } from '../../content/projects/types.js'
import { AppError } from '../../lib/errors.js'
import { type ResourceRecord, ResourceModel } from '../resources/resource.model.js'
import { serializeResource } from '../resources/resources.service.js'
import { type ProjectRecord, ProjectModel, taskKeysOf } from './project.model.js'
import { SubmissionModel } from './submission.model.js'
import { type ProjectStatus, type UserProjectRecord, UserProjectModel } from './userProject.model.js'

export const projectNotFound = () => new AppError(404, 'PROJECT_NOT_FOUND', 'That project does not exist.')
const notInWorkspace = () => new AppError(404, 'PROJECT_NOT_STARTED', 'Add this project to your workspace first.')
const taskNotFound = () => new AppError(404, 'TASK_NOT_FOUND', 'That task is not part of this project.')

/* ---------- Serialisation ---------- */

export function serializeProjectSummary(p: ProjectRecord) {
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    career: p.career,
    difficulty: p.difficulty,
    hours: p.hours,
    skills: p.skills,
    technologies: p.technologies,
    milestoneCount: p.milestones.length,
    taskCount: p.taskCount,
    status: p.status,
  }
}
export type ProjectSummary = ReturnType<typeof serializeProjectSummary>

function serializeProjectDetail(p: ProjectRecord, resources: ResourceRecord[]) {
  return {
    ...serializeProjectSummary(p),
    overview: p.overview,
    problem: p.problem,
    objectives: p.objectives,
    features: p.features,
    technicalRequirements: p.technicalRequirements,
    stack: p.stack,
    deliverables: p.deliverables,
    acceptanceCriteria: p.acceptanceCriteria,
    prerequisites: p.prerequisites,
    stages: p.stages.map((s) => ({ career: s.career, stageKey: s.stageKey, title: s.title })),
    topics: p.topics.map((t) => ({ career: t.career, topicKey: t.topicKey, title: t.title })),
    resources: resources.map(serializeResource),
    milestones: p.milestones.map((m) => ({
      key: m.key,
      title: m.title,
      summary: m.summary,
      guidance: m.guidance,
      tasks: m.tasks.map((t) => ({ key: t.key, title: t.title, detail: t.detail ?? null })),
    })),
    updatedAt: p.updatedAt.toISOString(),
  }
}

/** Progress worked out from the tasks the learner has actually completed, against the project's current tasks. */
export function progressOf(project: Pick<ProjectRecord, 'milestones'>, up: Pick<UserProjectRecord, 'completedTasks'>) {
  const done = new Set(up.completedTasks.map((t) => t.taskKey))
  const keys = taskKeysOf(project)
  const completed = keys.filter((key) => done.has(key))
  return {
    completedTasks: completed,
    completed: completed.length,
    total: keys.length,
    percent: keys.length ? Math.round((completed.length / keys.length) * 100) : 0,
    milestones: project.milestones.map((m) => ({
      key: m.key,
      completed: m.tasks.filter((t) => done.has(t.key)).length,
      total: m.tasks.length,
    })),
  }
}

function serializeMine(project: ProjectRecord, up: UserProjectRecord, hasSubmission: boolean) {
  return {
    status: up.status as ProjectStatus,
    startedAt: up.startedAt ? up.startedAt.toISOString() : null,
    completedAt: up.completedAt ? up.completedAt.toISOString() : null,
    lastActivityAt: up.lastActivityAt.toISOString(),
    addedAt: up.createdAt.toISOString(),
    hasSubmission,
    ...progressOf(project, up),
  }
}
export type MyProjectState = ReturnType<typeof serializeMine>

/* ---------- Discovery ---------- */

export interface ProjectFilters {
  q?: string
  path?: CareerPathSlug
  level?: ProjectLevel
  tech?: string
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Status and percent of each of the user's projects, keyed by slug, for lists. */
async function myStatuses(userId: Types.ObjectId | null, projects: ProjectRecord[]) {
  if (!userId || projects.length === 0) return {}
  const ups = await UserProjectModel.find({ user: userId, project: { $in: projects.map((p) => p._id) } }).lean<UserProjectRecord[]>()
  const byId = new Map(projects.map((p) => [String(p._id), p]))
  return Object.fromEntries(
    ups.map((up) => {
      const project = byId.get(String(up.project))!
      return [project.slug, { status: up.status as ProjectStatus, percent: progressOf(project, up).percent }]
    }),
  )
}

export async function listProjects(userId: Types.ObjectId | null, filters: ProjectFilters, page: number, pageSize: number) {
  const query: Record<string, unknown> = { status: 'published' }
  const terms = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  if (terms.length) query.$and = terms.map((term) => ({ searchText: { $regex: escapeRegex(term) } }))
  if (filters.path) query.career = filters.path
  if (filters.level) query.difficulty = filters.level
  if (filters.tech) query.technologies = { $regex: escapeRegex(filters.tech), $options: 'i' }

  const [docs, total, techDocs] = await Promise.all([
    ProjectModel.find(query).sort({ order: 1, _id: 1 }).skip((page - 1) * pageSize).limit(pageSize).lean<ProjectRecord[]>(),
    ProjectModel.countDocuments(query),
    ProjectModel.find({ status: 'published' }, { technologies: 1 }).lean(),
  ])
  const technologies = [...new Set(techDocs.flatMap((p) => p.technologies))].sort((a, b) => a.localeCompare(b))
  return {
    items: docs.map(serializeProjectSummary),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    facets: { technologies },
    mine: await myStatuses(userId, docs),
  }
}

/**
 * A project for its detail page. Archived projects stay readable for learners
 * who already have them in their workspace, so their history is never lost.
 */
export async function getProjectDetail(userId: Types.ObjectId | null, slug: string) {
  const project = await ProjectModel.findOne({ slug }).lean<ProjectRecord>()
  if (!project) throw projectNotFound()
  const up = userId ? await UserProjectModel.findOne({ user: userId, project: project._id }).lean<UserProjectRecord>() : null
  if (project.status !== 'published' && !up) throw projectNotFound()
  const [resources, submission] = await Promise.all([
    ResourceModel.find({ slug: { $in: project.resources }, status: 'published' }).lean<ResourceRecord[]>(),
    up ? SubmissionModel.exists({ userProject: up._id }) : null,
  ])
  const ordered = project.resources.flatMap((slug) => resources.filter((r) => r.slug === slug))
  return { project: serializeProjectDetail(project, ordered), mine: up ? serializeMine(project, up, Boolean(submission)) : null }
}

/** Projects linked to each stage and topic of one roadmap, with the user's status where signed in. */
export async function roadmapProjects(userId: Types.ObjectId | null, career: CareerPathSlug) {
  const docs = await ProjectModel.find({ status: 'published', $or: [{ 'stages.career': career }, { 'topics.career': career }] })
    .sort({ order: 1 })
    .lean<ProjectRecord[]>()
  const stages: Record<string, ProjectSummary[]> = {}
  const topics: Record<string, ProjectSummary[]> = {}
  for (const p of docs) {
    for (const s of p.stages) if (s.career === career) (stages[s.stageKey] ??= []).push(serializeProjectSummary(p))
    for (const t of p.topics) if (t.career === career) (topics[t.topicKey] ??= []).push(serializeProjectSummary(p))
  }
  return { stages, topics, mine: await myStatuses(userId, docs) }
}

/* ---------- The learner's workspace: every query is scoped to their user id ---------- */

async function publishedProject(slug: string) {
  const project = await ProjectModel.findOne({ slug, status: 'published' }).lean<ProjectRecord>()
  if (!project) throw projectNotFound()
  return project
}

/** The user's record for a project (archived projects included), or 404. */
export async function ownProject(userId: Types.ObjectId, slug: string) {
  const project = await ProjectModel.findOne({ slug }).lean<ProjectRecord>()
  if (!project) throw projectNotFound()
  const up = await UserProjectModel.findOne({ user: userId, project: project._id }).lean<UserProjectRecord>()
  if (!up) throw notInWorkspace()
  return { project, up }
}

async function stateOf(userId: Types.ObjectId, slug: string) {
  const { project, up } = await ownProject(userId, slug)
  const submission = await SubmissionModel.exists({ userProject: up._id })
  return serializeMine(project, up, Boolean(submission))
}

/** Adds a project to the workspace (not started), or starts it straight away. */
export async function addToWorkspace(userId: Types.ObjectId, slug: string, start: boolean) {
  const project = await publishedProject(slug)
  const now = new Date()
  const status: ProjectStatus = start ? 'in-progress' : 'not-started'
  try {
    await UserProjectModel.create({
      user: userId,
      project: project._id,
      projectSlug: project.slug,
      status,
      startedAt: start ? now : null,
      history: [{ status, at: now }],
      lastActivityAt: now,
    })
    return { created: true, mine: await stateOf(userId, slug) }
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error
  }
  // Already in the workspace: starting moves a saved project to in progress.
  if (start) {
    await UserProjectModel.updateOne(
      { user: userId, project: project._id, status: 'not-started' },
      { $set: { status: 'in-progress', startedAt: now, lastActivityAt: now }, $push: { history: { status: 'in-progress', at: now } } },
    )
  }
  return { created: false, mine: await stateOf(userId, slug) }
}

/** Which status changes are allowed from each status. */
const transitions: Record<ProjectStatus, ProjectStatus[]> = {
  'not-started': ['in-progress', 'abandoned'],
  'in-progress': ['paused', 'completed', 'abandoned'],
  paused: ['in-progress', 'completed', 'abandoned'],
  completed: ['in-progress'],
  abandoned: ['in-progress'],
}

export async function setStatus(userId: Types.ObjectId, slug: string, next: ProjectStatus) {
  const { project, up } = await ownProject(userId, slug)
  const current = up.status as ProjectStatus
  if (current === next) return stateOf(userId, slug)
  if (!transitions[current].includes(next))
    throw new AppError(409, 'INVALID_STATUS_CHANGE', `A project that is ${current.replace('-', ' ')} cannot be marked ${next.replace('-', ' ')}.`)
  if (next === 'completed') {
    const progress = progressOf(project, up)
    if (progress.completed < progress.total)
      throw new AppError(409, 'TASKS_INCOMPLETE', `Complete all ${progress.total} tasks before marking the project complete (${progress.total - progress.completed} left).`)
  }
  const now = new Date()
  const set: Record<string, unknown> = { status: next, lastActivityAt: now }
  if (next === 'in-progress' && !up.startedAt) set.startedAt = now
  if (next === 'completed') set.completedAt = now
  if (current === 'completed') set.completedAt = null
  // The status guard makes concurrent changes safe: only one of them applies.
  const result = await UserProjectModel.updateOne(
    { _id: up._id, user: userId, status: current },
    { $set: set, $push: { history: { $each: [{ status: next, at: now }], $slice: -100 } } },
  )
  if (result.matchedCount === 0) throw new AppError(409, 'STATUS_CHANGED', 'This project was just updated elsewhere. Reload and try again.')
  return stateOf(userId, slug)
}

/** Marks a task done or not done. Working on a saved or paused project puts it in progress. */
export async function setTask(userId: Types.ObjectId, slug: string, taskKey: string, done: boolean) {
  const { project, up } = await ownProject(userId, slug)
  if (!taskKeysOf(project).includes(taskKey)) throw taskNotFound()
  const status = up.status as ProjectStatus
  if (status === 'completed' || status === 'abandoned')
    throw new AppError(409, 'PROJECT_CLOSED', `This project is ${status}. Resume it to change its tasks.`)
  const now = new Date()
  const set: Record<string, unknown> = { lastActivityAt: now }
  const push: Record<string, unknown> = {}
  if (status !== 'in-progress') {
    set.status = 'in-progress'
    if (!up.startedAt) set.startedAt = now
    push.history = { status: 'in-progress', at: now }
  }
  if (done) {
    await UserProjectModel.updateOne(
      { _id: up._id, user: userId, 'completedTasks.taskKey': { $ne: taskKey } },
      { $set: set, $push: { ...push, completedTasks: { taskKey, completedAt: now } } },
    )
  } else {
    await UserProjectModel.updateOne(
      { _id: up._id, user: userId },
      { $set: set, $pull: { completedTasks: { taskKey } }, ...(push.history ? { $push: push } : {}) },
    )
  }
  return stateOf(userId, slug)
}

/** Removes a project the learner saved but never worked on. Anything with work in it is kept (abandon it instead). */
export async function removeFromWorkspace(userId: Types.ObjectId, slug: string) {
  const { up } = await ownProject(userId, slug)
  const submission = await SubmissionModel.exists({ userProject: up._id })
  if (up.status !== 'not-started' || up.completedTasks.length > 0 || submission)
    throw new AppError(409, 'PROJECT_HAS_WORK', 'Only projects you haven’t started can be removed. Mark it as abandoned instead.')
  await UserProjectModel.deleteOne({ _id: up._id, user: userId })
}

/** Every project in the learner's workspace, most recently active first. */
export async function listMyProjects(userId: Types.ObjectId) {
  const ups = await UserProjectModel.find({ user: userId }).sort({ lastActivityAt: -1 }).limit(500).lean<UserProjectRecord[]>()
  const [projects, submissions] = await Promise.all([
    ProjectModel.find({ _id: { $in: ups.map((u) => u.project) } }).lean<ProjectRecord[]>(),
    SubmissionModel.find({ userProject: { $in: ups.map((u) => u._id) } }, { userProject: 1 }).lean(),
  ])
  const byId = new Map(projects.map((p) => [String(p._id), p]))
  const submitted = new Set(submissions.map((s) => String(s.userProject)))
  return ups.flatMap((up) => {
    const project = byId.get(String(up.project))
    if (!project) return []
    return [{ project: serializeProjectSummary(project), mine: serializeMine(project, up, submitted.has(String(up._id))) }]
  })
}
export type MyProject = Awaited<ReturnType<typeof listMyProjects>>[number]

/** The dashboard's project panel: only the learner's own records and real counts. */
export async function projectDashboard(userId: Types.ObjectId, careerPath: CareerPathSlug | null) {
  const mine = await listMyProjects(userId)
  const active = mine.filter((p) => p.mine.status === 'in-progress' || p.mine.status === 'paused')
  const taken = new Set(mine.map((p) => p.project.slug))
  const recommendedQuery: Record<string, unknown> = { status: 'published', slug: { $nin: [...taken] }, difficulty: { $in: ['beginner', 'intermediate'] } }
  if (careerPath) recommendedQuery.career = careerPath
  const recommended = await ProjectModel.find(recommendedQuery).sort({ order: 1 }).limit(3).lean<ProjectRecord[]>()
  return {
    counts: {
      total: mine.length,
      active: active.length,
      completed: mine.filter((p) => p.mine.status === 'completed').length,
      saved: mine.filter((p) => p.mine.status === 'not-started').length,
    },
    active: active.slice(0, 3),
    recent: mine.slice(0, 4),
    recommended: recommended.map(serializeProjectSummary),
  }
}
