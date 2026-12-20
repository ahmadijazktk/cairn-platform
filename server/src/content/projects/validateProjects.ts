import { topicIndex } from '../learning/validateLearning.js'
import type { ResourceContent } from '../learning/types.js'
import type { CareerContent } from '../types.js'
import { projectLevels, type ProjectContent } from './types.js'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const nonEmpty = (list: string[]) => list.length > 0 && list.every((item) => item.trim().length > 0)

/** Every problem with the project content; empty when it is safe to sync. */
export function validateProjects(careers: CareerContent[], resources: ResourceContent[], projects: ProjectContent[]): string[] {
  const problems: string[] = []
  const topics = topicIndex(careers)
  const careerSlugs = new Set(careers.map((c) => c.slug))
  const stages = new Set(careers.flatMap((c) => c.roadmap.stages.map((s) => `${c.slug}/${s.key}`)))
  const resourceSlugs = new Set(resources.map((r) => r.slug))
  const slugs = new Set<string>()

  for (const p of projects) {
    const at = `project ${p.slug}`
    if (!SLUG.test(p.slug)) problems.push(`${at}: slug must be kebab-case`)
    if (slugs.has(p.slug)) problems.push(`${at}: duplicate slug`)
    slugs.add(p.slug)
    if (!careerSlugs.has(p.career)) problems.push(`${at}: unknown career ${p.career}`)
    if (!projectLevels.includes(p.difficulty)) problems.push(`${at}: unknown difficulty ${p.difficulty}`)
    if (p.title.trim().length < 3) problems.push(`${at}: title too short`)
    if (p.summary.length < 30 || p.summary.length > 240) problems.push(`${at}: summary must be 30–240 characters`)
    for (const [name, text] of [['overview', p.overview], ['problem', p.problem]] as const)
      if (text.trim().length < 60) problems.push(`${at}: ${name} too short`)
    if (!Number.isInteger(p.hours) || p.hours < 2 || p.hours > 200) problems.push(`${at}: hours must be 2–200`)
    const lists = { skills: p.skills, technologies: p.technologies, objectives: p.objectives, features: p.features, technicalRequirements: p.technicalRequirements, stack: p.stack, deliverables: p.deliverables, acceptanceCriteria: p.acceptanceCriteria, prerequisites: p.prerequisites }
    for (const [name, list] of Object.entries(lists)) if (!nonEmpty(list)) problems.push(`${at}: ${name} must list at least one item`)
    if (p.features.length < 3) problems.push(`${at}: needs at least three required features`)
    if (p.acceptanceCriteria.length < 3) problems.push(`${at}: needs at least three acceptance criteria`)
    if (p.stages.length === 0) problems.push(`${at}: must link to at least one roadmap stage`)
    for (const ref of p.stages) if (!stages.has(ref)) problems.push(`${at}: unknown stage ${ref}`)
    if (p.topics.length === 0) problems.push(`${at}: must link to at least one roadmap topic`)
    for (const ref of p.topics) if (!topics.has(ref)) problems.push(`${at}: unknown roadmap topic ${ref}`)
    if (new Set(p.topics).size !== p.topics.length) problems.push(`${at}: a topic is listed twice`)
    for (const slug of p.resources) if (!resourceSlugs.has(slug)) problems.push(`${at}: unknown resource ${slug}`)

    const minMilestones = p.difficulty === 'advanced' ? 3 : 2
    if (p.milestones.length < minMilestones) problems.push(`${at}: needs at least ${minMilestones} milestones`)
    const milestoneKeys = new Set<string>()
    const taskKeys = new Set<string>()
    for (const m of p.milestones) {
      const mat = `${at} milestone ${m.key}`
      if (!SLUG.test(m.key)) problems.push(`${mat}: key must be kebab-case`)
      if (milestoneKeys.has(m.key)) problems.push(`${mat}: duplicate key`)
      milestoneKeys.add(m.key)
      if (!nonEmpty(m.guidance)) problems.push(`${mat}: needs guidance`)
      if (m.tasks.length === 0) problems.push(`${mat}: needs at least one task`)
      for (const t of m.tasks) {
        if (!SLUG.test(t.key)) problems.push(`${mat} task ${t.key}: key must be kebab-case`)
        // Task keys are unique across the whole project, so progress is stored by task key alone.
        if (taskKeys.has(t.key)) problems.push(`${mat} task ${t.key}: duplicate task key in project`)
        taskKeys.add(t.key)
        if (t.title.trim().length < 3) problems.push(`${mat} task ${t.key}: title too short`)
      }
    }
  }
  return problems
}
