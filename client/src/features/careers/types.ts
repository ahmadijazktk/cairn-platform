/**
 * Career, roadmap and progress shapes as the API returns them
 * (server/src/modules/careers/careers.service.ts and progress.service.ts).
 */
import type { Difficulty, FieldId, StageLevel, StartingLevel, WeeklyPace } from './taxonomy'

export interface CareerSummary {
  slug: string
  title: string
  field: FieldId
  tagline: string
  summary: string
  difficulty: Difficulty
  duration: { label: string; minMonths: number; maxMonths: number }
  coreSkills: string[]
  technologies: Array<{ group: string; items: string[] }>
  roles: Array<{ title: string; level: 'Entry' | 'Mid' | 'Senior' }>
  roadmap: { stageCount: number; topicCount: number; optionalTopicCount: number; requiredHours: number } | null
}

export interface CareerDetail extends CareerSummary {
  overview: string[]
  dayToDay: string
  responsibilities: string[]
  skills: { core: string[]; professional: string[] }
  prerequisites: string[]
  industries: string[]
  goodFit: string[]
  related: string[]
  outline: Array<{
    key: string
    title: string
    level: StageLevel
    description: string
    requiredHours: number
    topics: Array<{ key: string; title: string; optional: boolean }>
  }>
}

export interface RoadmapTopic {
  key: string
  title: string
  summary: string
  why: string
  prerequisites: string[]
  concepts: string[]
  outcome: string
  hours: number
  optional: boolean
}

export interface RoadmapStage {
  key: string
  title: string
  level: StageLevel
  description: string
  objectives: string[]
  skills: string[]
  technologies: string[]
  exercises: string[]
  outcomes: string[]
  checkpoint: string
  topics: RoadmapTopic[]
}

export interface Roadmap {
  version: number
  stageCount: number
  topicCount: number
  optionalTopicCount: number
  requiredHours: number
  stages: RoadmapStage[]
}

export interface RoadmapResponse {
  career: CareerSummary
  roadmap: Roadmap
}

export type StageStatus = 'completed' | 'in-progress' | 'not-started'

export interface ResumePoint {
  stageKey: string
  topicKey: string
  title: string
}

export interface RoadmapProgress {
  careerSlug: string
  isPrimary: boolean
  preferences: { startingLevel: StartingLevel | null; weeklyPace: WeeklyPace | null }
  completedTopics: Array<{ topicKey: string; completedAt: string }>
  overall: {
    completed: number
    total: number
    percent: number
    optionalCompleted: number
    optionalTotal: number
    requiredHours: number
    remainingHours: number
  }
  stages: Array<{
    key: string
    status: StageStatus
    completed: number
    total: number
    optionalCompleted: number
    optionalTotal: number
    remainingHours: number
  }>
  stagesCompleted: number
  totalStages: number
  currentStageKey: string | null
  resume: ResumePoint | null
  upNext: Array<{ key: string; title: string; stageKey: string }>
  lastActivityAt: string | null
  retiredCompletions: number
  schedule: { weeklyPace: WeeklyPace; weeksMin: number; weeksMax: number } | null
}

/** The short form used on the dashboard and profile. */
export interface RoadmapSummary {
  careerSlug: string
  isPrimary: boolean
  overall: RoadmapProgress['overall']
  stagesCompleted: number
  totalStages: number
  stages: Array<{ key: string; title: string; status: StageStatus; completed: number; total: number }>
  currentStage: { key: string; title: string | null } | null
  resume: ResumePoint | null
  upNext: RoadmapProgress['upNext']
  lastActivityAt: string | null
}
