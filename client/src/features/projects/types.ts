/** Shapes returned by the API (server/src/modules/projects). */
import type { Resource } from '@/features/resources/types'

export const projectLevels = ['beginner', 'intermediate', 'advanced'] as const
export type ProjectLevel = (typeof projectLevels)[number]

export const projectStatuses = ['not-started', 'in-progress', 'paused', 'completed', 'abandoned'] as const
export type ProjectStatus = (typeof projectStatuses)[number]

export interface ProjectSummary {
  slug: string
  title: string
  summary: string
  career: string
  difficulty: ProjectLevel
  hours: number
  skills: string[]
  technologies: string[]
  milestoneCount: number
  taskCount: number
  status: 'published' | 'draft' | 'archived'
}

export interface ProjectTask {
  key: string
  title: string
  detail: string | null
}

export interface ProjectMilestone {
  key: string
  title: string
  summary: string
  guidance: string[]
  tasks: ProjectTask[]
}

export interface ProjectDetail extends ProjectSummary {
  overview: string
  problem: string
  objectives: string[]
  features: string[]
  technicalRequirements: string[]
  /** "Tool: why it fits" lines. */
  stack: string[]
  deliverables: string[]
  acceptanceCriteria: string[]
  prerequisites: string[]
  stages: Array<{ career: string; stageKey: string; title: string }>
  topics: Array<{ career: string; topicKey: string; title: string }>
  resources: Resource[]
  milestones: ProjectMilestone[]
  updatedAt: string
}

/** The learner's own state for one project. Progress counts only the project's current tasks. */
export interface MyProjectState {
  status: ProjectStatus
  startedAt: string | null
  completedAt: string | null
  lastActivityAt: string
  addedAt: string
  hasSubmission: boolean
  completedTasks: string[]
  completed: number
  total: number
  percent: number
  milestones: Array<{ key: string; completed: number; total: number }>
}

export type MineMap = Record<string, { status: ProjectStatus; percent: number }>

export interface ProjectList {
  items: ProjectSummary[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  facets: { technologies: string[] }
  mine: MineMap
}

export interface MyProject {
  project: ProjectSummary
  mine: MyProjectState
}

export interface RoadmapProjects {
  stages: Record<string, ProjectSummary[]>
  topics: Record<string, ProjectSummary[]>
  mine: MineMap
}

export interface ProjectImage {
  id: string
  url: string
}

export interface Submission {
  id: string
  project: { slug: string; title: string; career: string | null; difficulty: ProjectLevel | null }
  repoUrl: string | null
  liveUrl: string | null
  description: string
  technologies: string[]
  images: ProjectImage[]
  learned: string
  challenges: string
  createdAt: string
  updatedAt: string
}

export interface SubmissionInput {
  repoUrl: string
  liveUrl: string
  description: string
  technologies: string[]
  images: string[]
  learned: string
  challenges: string
}

export interface ProjectDashboard {
  counts: { total: number; active: number; completed: number; saved: number }
  active: MyProject[]
  recent: MyProject[]
  recommended: ProjectSummary[]
}
