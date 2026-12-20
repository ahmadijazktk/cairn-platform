/**
 * CAIRN's practical projects, as authored in this folder.
 * src/modules/projects/project.sync.ts validates them against the roadmaps and
 * the resource library and writes them to MongoDB.
 *
 * Rules for authors:
 * - Requirements must be specific enough to build from without guessing,
 *   but never a finished solution: guidance points the way, the learner
 *   writes the code (or the designs, analyses, configurations…).
 * - Milestone and task keys are stable identifiers: learners' progress is
 *   stored against them. Reword freely; never reuse a key for different work.
 *   A removed task keeps its completion record but stops counting.
 */
import type { CareerPathSlug } from '../../config/catalog.js'
import type { TopicRef } from '../learning/types.js'

export const projectLevels = ['beginner', 'intermediate', 'advanced'] as const
export type ProjectLevel = (typeof projectLevels)[number]

export type StageRef = `${CareerPathSlug}/${string}`

export interface TaskContent {
  key: string
  title: string
  /** What "done" means for this task, when the title alone is not enough. */
  detail?: string
}

export interface MilestoneContent {
  key: string
  title: string
  summary: string
  /** Step-by-step direction for this milestone: what to work out, not the answer. */
  guidance: string[]
  tasks: TaskContent[]
}

export interface ProjectContent {
  slug: string
  title: string
  /** One or two sentences for lists. */
  summary: string
  /** What the learner builds, in a paragraph. */
  overview: string
  /** The real-world problem the project solves. */
  problem: string
  /** The career path the project belongs to. */
  career: CareerPathSlug
  difficulty: ProjectLevel
  /** Realistic focused hours for someone at the right level. */
  hours: number
  skills: string[]
  technologies: string[]
  objectives: string[]
  /** Features the result must have. */
  features: string[]
  technicalRequirements: string[]
  /** Suggested stack: each entry is "Tool: why". */
  stack: string[]
  deliverables: string[]
  acceptanceCriteria: string[]
  prerequisites: string[]
  stages: StageRef[]
  topics: TopicRef[]
  /** Slugs of resources in the library. */
  resources: string[]
  milestones: MilestoneContent[]
}
