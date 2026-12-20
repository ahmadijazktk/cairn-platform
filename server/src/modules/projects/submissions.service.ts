import type { Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { PortfolioEntryModel } from '../portfolio/portfolioEntry.model.js'
import { ProjectModel, type ProjectRecord } from './project.model.js'
import { imageUrl, ownImageIds, pruneImages } from './projectImages.js'
import { ownProject } from './projects.service.js'
import { type SubmissionRecord, SubmissionModel } from './submission.model.js'

export interface SubmissionInput {
  repoUrl?: string | null
  liveUrl?: string | null
  description: string
  technologies: string[]
  images: string[]
  learned: string
  challenges?: string
}

export function serializeSubmission(s: SubmissionRecord, project?: Pick<ProjectRecord, 'slug' | 'title' | 'career' | 'difficulty'> | null) {
  return {
    id: String(s._id),
    project: project ? { slug: project.slug, title: project.title, career: project.career, difficulty: project.difficulty } : { slug: s.projectSlug, title: s.projectSlug, career: null, difficulty: null },
    repoUrl: s.repoUrl ?? null,
    liveUrl: s.liveUrl ?? null,
    description: s.description,
    technologies: s.technologies,
    images: s.images.map((id) => ({ id: String(id), url: imageUrl(id) })),
    learned: s.learned,
    challenges: s.challenges ?? '',
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }
}
export type SubmissionView = ReturnType<typeof serializeSubmission>

export async function getMySubmission(userId: Types.ObjectId, slug: string) {
  const { project, up } = await ownProject(userId, slug)
  const submission = await SubmissionModel.findOne({ user: userId, userProject: up._id }).lean<SubmissionRecord>()
  return submission ? serializeSubmission(submission, project) : null
}

/** Creates or updates the submission for one of the user's projects. */
export async function saveSubmission(userId: Types.ObjectId, slug: string, input: SubmissionInput) {
  const { project, up } = await ownProject(userId, slug)
  if (up.status === 'not-started') throw new AppError(409, 'PROJECT_NOT_STARTED', 'Start the project before submitting your work.')
  if (!input.repoUrl && !input.liveUrl)
    throw new AppError(400, 'VALIDATION_ERROR', 'Add a repository link, a live link or both.', { repoUrl: 'Add a repository link, a live link or both.' })
  const images = await ownImageIds(userId, input.images)
  const fields = {
    repoUrl: input.repoUrl || null,
    liveUrl: input.liveUrl || null,
    description: input.description,
    technologies: [...new Set(input.technologies)],
    images,
    learned: input.learned,
    challenges: input.challenges ?? '',
  }
  const existing = await SubmissionModel.findOne({ user: userId, userProject: up._id }, { _id: 1 }).lean()
  await SubmissionModel.updateOne(
    { user: userId, userProject: up._id },
    { $set: fields, $setOnInsert: { user: userId, userProject: up._id, project: project._id, projectSlug: project.slug } },
    { upsert: true, runValidators: true },
  )
  await pruneImages(userId, { includeRecent: false })
  const saved = await SubmissionModel.findOne({ user: userId, userProject: up._id }).lean<SubmissionRecord>()
  return { submission: serializeSubmission(saved!, project), created: !existing }
}

/** All of the user's submissions, newest change first. */
export async function listMySubmissions(userId: Types.ObjectId) {
  const submissions = await SubmissionModel.find({ user: userId }).sort({ updatedAt: -1 }).limit(500).lean<SubmissionRecord[]>()
  const [projects, entries] = await Promise.all([
    ProjectModel.find({ _id: { $in: submissions.map((s) => s.project) } }, { slug: 1, title: 1, career: 1, difficulty: 1 }).lean(),
    PortfolioEntryModel.find({ user: userId, kind: 'cairn' }, { submission: 1 }).lean(),
  ])
  const byId = new Map(projects.map((p) => [String(p._id), p]))
  const inPortfolio = new Set(entries.map((e) => String(e.submission)))
  return submissions.map((s) => ({
    ...serializeSubmission(s, byId.get(String(s.project)) as ProjectRecord | undefined),
    inPortfolio: inPortfolio.has(String(s._id)),
  }))
}
