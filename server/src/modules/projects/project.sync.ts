import { createHash } from 'node:crypto'
import { careerContent } from '../../content/index.js'
import { resourceContent } from '../../content/learning/index.js'
import { projectContent } from '../../content/projects/index.js'
import type { ProjectContent } from '../../content/projects/types.js'
import { validateProjects } from '../../content/projects/validateProjects.js'
import { ProjectModel } from './project.model.js'

export interface ProjectSyncReport {
  created: number
  updated: number
  unchanged: number
  adminOwned: number
  archived: number
}

const hashOf = (project: ProjectContent, order: number) => createHash('sha256').update(JSON.stringify({ project, order })).digest('hex')

function titles() {
  const topics = new Map<string, string>()
  const stages = new Map<string, string>()
  for (const c of careerContent)
    for (const s of c.roadmap.stages) {
      stages.set(`${c.slug}/${s.key}`, s.title)
      for (const t of s.topics) topics.set(`${c.slug}/${t.key}`, t.title)
    }
  return { topics, stages }
}

/**
 * Writes the authored projects in src/content/projects to MongoDB after
 * checking them against the roadmaps and the resource library. Unchanged
 * projects are skipped, admin-edited ones are left alone, and removed ones are
 * archived (never deleted), so learners keep their history.
 */
export async function syncProjects(projects = projectContent): Promise<ProjectSyncReport> {
  const problems = validateProjects(careerContent, resourceContent, projects)
  if (problems.length) throw new Error(`Project content is invalid:\n- ${problems.join('\n- ')}`)

  const names = titles()
  const report: ProjectSyncReport = { created: 0, updated: 0, unchanged: 0, adminOwned: 0, archived: 0 }
  const existing = new Map((await ProjectModel.find({}, { slug: 1, managedBy: 1, contentHash: 1 }).lean()).map((p) => [p.slug, p]))

  for (const [order, p] of projects.entries()) {
    const current = existing.get(p.slug)
    const contentHash = hashOf(p, order)
    if (current?.managedBy === 'admin') {
      report.adminOwned++
      continue
    }
    if (current?.contentHash === contentHash) {
      report.unchanged++
      continue
    }
    const split = (ref: string) => ref.split('/') as [string, string]
    const fields = {
      title: p.title,
      summary: p.summary,
      overview: p.overview,
      problem: p.problem,
      career: p.career,
      difficulty: p.difficulty,
      hours: p.hours,
      skills: p.skills,
      technologies: p.technologies,
      objectives: p.objectives,
      features: p.features,
      technicalRequirements: p.technicalRequirements,
      stack: p.stack,
      deliverables: p.deliverables,
      acceptanceCriteria: p.acceptanceCriteria,
      prerequisites: p.prerequisites,
      stages: p.stages.map((ref) => {
        const [career, stageKey] = split(ref)
        return { career, stageKey, title: names.stages.get(ref) ?? stageKey }
      }),
      topics: p.topics.map((ref) => {
        const [career, topicKey] = split(ref)
        return { career, topicKey, title: names.topics.get(ref) ?? topicKey }
      }),
      resources: p.resources,
      milestones: p.milestones.map((m) => ({ ...m, tasks: m.tasks.map((t) => ({ key: t.key, title: t.title, detail: t.detail ?? null })) })),
      taskCount: p.milestones.reduce((n, m) => n + m.tasks.length, 0),
      order,
      contentHash,
      status: 'published',
      searchText: [p.title, p.summary, ...p.technologies, ...p.skills].join(' ').toLowerCase(),
    }
    await ProjectModel.updateOne({ slug: p.slug }, { $set: fields, $setOnInsert: { slug: p.slug, managedBy: 'seed' } }, { upsert: true, runValidators: true })
    if (current) report.updated++
    else report.created++
  }

  const slugs = new Set(projects.map((p) => p.slug))
  const removed = [...existing.values()].filter((p) => p.managedBy === 'seed' && !slugs.has(p.slug)).map((p) => p.slug)
  if (removed.length) {
    const result = await ProjectModel.updateMany({ slug: { $in: removed }, status: { $ne: 'archived' } }, { $set: { status: 'archived' } })
    report.archived = result.modifiedCount
  }
  return report
}

export function logProjectSync(report: ProjectSyncReport) {
  if (report.created || report.updated || report.archived)
    console.info(`Projects synced: ${report.created} created, ${report.updated} updated, ${report.archived} archived`)
}
