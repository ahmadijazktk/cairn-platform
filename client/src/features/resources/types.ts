/** Learning resources as the API returns them, with display labels for each option. */

export const resourceTypes = ['documentation', 'course', 'video', 'article', 'interactive', 'practice', 'book', 'guide'] as const
export type ResourceType = (typeof resourceTypes)[number]

export const difficulties = ['beginner', 'intermediate', 'advanced', 'all-levels'] as const
export type Difficulty = (typeof difficulties)[number]

export const pricings = ['free', 'freemium', 'paid'] as const
export type Pricing = (typeof pricings)[number]

export const languages = ['en', 'hi'] as const
export type Language = (typeof languages)[number]

export const resourceSorts = ['recommended', 'title', 'newest'] as const
export type ResourceSort = (typeof resourceSorts)[number]

export const typeLabels: Record<ResourceType, string> = {
  documentation: 'Documentation',
  course: 'Course',
  video: 'Video',
  article: 'Article',
  interactive: 'Interactive',
  practice: 'Practice',
  book: 'Book',
  guide: 'Official guide',
}

export const difficultyLabels: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  'all-levels': 'All levels',
}

export const pricingLabels: Record<Pricing, string> = {
  free: 'Free',
  freemium: 'Free + paid',
  paid: 'Paid',
}

export const languageLabels: Record<Language, string> = { en: 'English', hi: 'Hindi' }

export const sortLabels: Record<ResourceSort, string> = {
  recommended: 'Recommended',
  title: 'Title A–Z',
  newest: 'Recently added',
}

export interface Resource {
  slug: string
  title: string
  description: string
  url: string
  imageUrl: string | null
  provider: string
  type: ResourceType
  category: string
  difficulty: Difficulty
  pricing: Pricing
  language: Language
  duration: string | null
  technologies: string[]
  careers: string[]
  /** Present only when an admin link check has actually run. */
  linkCheck: { status: string; checkedAt: string } | null
}

export interface ResourcePage {
  items: Resource[]
  page: number
  pageSize: number
  total: number
  pageCount: number
  facets: Record<'type' | 'level' | 'price' | 'lang' | 'path' | 'tech', Record<string, number>>
}

export interface CourseLessonRef {
  slug: string
  title: string
  lessonKey: string
  lessonTitle: string
}

/** Recommended resources and covering course lessons for every topic of one roadmap. */
export interface RoadmapLearning {
  topics: Record<string, Resource[]>
  courses: Record<string, CourseLessonRef[]>
}

export interface SavedResource {
  savedAt: string
  resource: Resource
}

/** The site a link leads to, shown so people know where they are going. */
export function linkDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
