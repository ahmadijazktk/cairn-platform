import type { Difficulty, Language, Pricing } from '@/features/resources/types'

export interface CourseSummary {
  slug: string
  title: string
  description: string
  provider: string
  /** `provider`: the provider's own course structure. `cairn`: CAIRN arranged the provider's free material into lessons. */
  arrangedBy: 'provider' | 'cairn'
  url: string
  imageUrl: string | null
  careers: string[]
  technologies: string[]
  difficulty: Difficulty
  pricing: Pricing
  language: Language
  duration: string | null
  moduleCount: number
  lessonCount: number
}

export interface CourseLesson {
  key: string
  title: string
  url: string
  summary: string | null
  topics: Array<{ career: string; topicKey: string }>
}

export interface CourseModule {
  key: string
  title: string
  summary: string | null
  lessons: CourseLesson[]
}

export interface CourseDetail extends CourseSummary {
  objectives: string[]
  updatedAt: string
  modules: CourseModule[]
}

export interface CourseProgressEnrolled {
  enrolled: true
  enrolledAt: string | null
  completedLessons: Array<{ lessonKey: string; completedAt: string }>
  completed: number
  total: number
  percent: number
  status: 'not-started' | 'in-progress' | 'completed'
  modules: Array<{ key: string; completed: number; total: number }>
  resume: { moduleKey: string; lessonKey: string; title: string; url: string } | null
  lastActivityAt: string | null
}

export type CourseProgress = CourseProgressEnrolled | { enrolled: false }

export interface Enrollment {
  course: CourseSummary
  progress: CourseProgressEnrolled
}

export interface CoursePage {
  items: CourseSummary[]
  page: number
  pageSize: number
  total: number
  pageCount: number
}
