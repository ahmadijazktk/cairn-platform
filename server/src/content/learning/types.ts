/**
 * CAIRN's curated learning resources and course plans, as authored in this
 * folder. The seed step (src/modules/resources/resource.sync.ts and
 * src/modules/courses/course.sync.ts) validates them and writes them to
 * MongoDB, which is what the API serves.
 *
 * Rules for authors:
 * - Every URL must point to the original provider. Never copy or host their content.
 * - Never invent ratings, prices, durations or course structure. Leave a field
 *   out when the provider does not state it.
 * - Every resource links to at least one roadmap topic (`career/topic-key`), so
 *   nothing in the library is disconnected from a roadmap.
 * - Slugs and lesson keys are stable identifiers. Bookmarks and lesson progress
 *   are stored against them: never reuse one for something else.
 */
import type { CareerPathSlug } from '../../config/catalog.js'

export const resourceTypes = [
  'documentation',
  'course',
  'video',
  'article',
  'interactive',
  'practice',
  'book',
  'guide',
] as const
export type ResourceType = (typeof resourceTypes)[number]

export const resourceCategories = [
  'web-development',
  'programming',
  'mobile',
  'design',
  'data-ai',
  'security',
  'cloud-devops',
  'testing',
  'game-development',
  'career-prep',
] as const
export type ResourceCategory = (typeof resourceCategories)[number]

export const difficulties = ['beginner', 'intermediate', 'advanced', 'all-levels'] as const
export type Difficulty = (typeof difficulties)[number]

export const pricings = ['free', 'freemium', 'paid'] as const
export type Pricing = (typeof pricings)[number]

export const languages = ['en', 'hi'] as const
export type Language = (typeof languages)[number]

/** `career-slug/topic-key`, checked against the roadmap content. */
export type TopicRef = `${CareerPathSlug}/${string}`

export interface ResourceContent {
  slug: string
  title: string
  provider: string
  url: string
  description: string
  type: ResourceType
  category: ResourceCategory
  difficulty: Difficulty
  pricing: Pricing
  language?: Language
  technologies: string[]
  topics: TopicRef[]
  /** Only when the provider states it, e.g. "About 300 hours". */
  duration?: string
}

export interface LessonContent {
  key: string
  title: string
  url: string
  summary?: string
  /** Roadmap topics this lesson helps with. Shown as a link; never auto-completed. */
  topics?: TopicRef[]
}

export interface ModuleContent {
  key: string
  title: string
  summary?: string
  lessons: LessonContent[]
}

export interface CourseContent {
  slug: string
  title: string
  provider: string
  /** Who arranged the lesson plan: the provider itself, or CAIRN over the provider's material. */
  arrangedBy: 'provider' | 'cairn'
  url: string
  description: string
  objectives: string[]
  careers: CareerPathSlug[]
  technologies: string[]
  difficulty: Difficulty
  pricing: Pricing
  language?: Language
  duration?: string
  modules: ModuleContent[]
}
