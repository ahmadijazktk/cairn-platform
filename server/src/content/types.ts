/**
 * The shape of CAIRN's career and roadmap content as authored in this folder.
 * The seed step (src/modules/careers/catalog.sync.ts) validates it and writes it
 * to MongoDB, which is what the API serves.
 *
 * Keys are stable identifiers. User progress is stored against topic keys, so:
 * - never reuse a key for a different topic;
 * - to rename a key, add the old one to the topic's `formerKeys`;
 * - to remove a topic that learners may have completed, list its key in the
 *   roadmap's `retiredTopicKeys`. The sync refuses otherwise.
 */
import type { CareerPathSlug, InterestArea } from '../config/catalog.js'

export type StageLevel = 'foundation' | 'intermediate' | 'advanced'

export interface TopicContent {
  key: string
  title: string
  /** What the learner will study. */
  summary: string
  /** Why the topic matters for this career. */
  why: string
  /** Keys of earlier topics in the same roadmap that this one builds on. */
  prerequisites?: string[]
  concepts: string[]
  /** What the learner should be able to do afterwards. */
  outcome: string
  /** Realistic focused study hours for someone new to the topic. */
  hours: number
  /** Optional topics are useful extras; they do not count towards stage completion. */
  optional?: boolean
  /** Earlier keys this topic was known by, so existing progress carries over. */
  formerKeys?: string[]
}

export interface StageContent {
  key: string
  title: string
  level: StageLevel
  description: string
  objectives: string[]
  skills: string[]
  technologies: string[]
  exercises: string[]
  outcomes: string[]
  /** The practical checkpoint that shows the stage is done, alongside its required topics. */
  checkpoint: string
  topics: TopicContent[]
}

export interface RoadmapContent {
  /** Bump when stages or topics change in a way learners should notice. */
  version: number
  stages: StageContent[]
  /** Topic keys that were deliberately removed. Completions of them are kept but no longer counted. */
  retiredTopicKeys?: string[]
}

export interface CareerProfileContent {
  slug: CareerPathSlug
  title: string
  field: InterestArea
  tagline: string
  summary: string
  /** The detailed description, in short paragraphs. */
  overview: string[]
  /** What professionals in this role actually do, in plain words. */
  dayToDay: string
  responsibilities: string[]
  skills: { core: string[]; professional: string[] }
  technologies: Array<{ group: string; items: string[] }>
  /** What a complete beginner should have, or be ready to pick up, before starting. */
  prerequisites: string[]
  roles: Array<{ title: string; level: 'Entry' | 'Mid' | 'Senior' }>
  industries: string[]
  goodFit: string[]
  /** 1 beginner-friendly, 2 moderate, 3 challenging. */
  difficulty: 1 | 2 | 3
  /** Typical time to job-ready from zero at 10–15 hours a week. */
  duration: { label: string; minMonths: number; maxMonths: number }
  related: CareerPathSlug[]
}

export interface CareerContent extends CareerProfileContent {
  roadmap: RoadmapContent
}

/** Identity helpers that give authoring files type checking and editor hints. */
export const defineProfile = (profile: CareerProfileContent) => profile
export const defineRoadmap = (roadmap: RoadmapContent) => roadmap
