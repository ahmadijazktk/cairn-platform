/** Shapes returned by the admin API (server/src/modules/admin). */
import type { Role } from '@/features/auth/types'

export type PublicationStatus = 'draft' | 'published' | 'archived'
export type ManagedBy = 'seed' | 'admin'
export type StatusCounts = { published: number; draft: number; archived: number; total: number }

export interface PlatformStats {
  range: { from: string; to: string }
  users: {
    total: number
    newInRange: number
    active: number
    activeLearners: number
    suspended: number
    byRole: Record<Role, number>
    registrations: { interval: 'day' | 'week'; buckets: Array<{ label: string; start: string; count: number }> }
  }
  content: {
    careers: { total: number; published: number; draft: number }
    roadmaps: { stages: number; topics: number }
    resources: StatusCounts
    courses: StatusCounts
    quizzes: StatusCounts
    projects: StatusCounts
  }
  community: { posts: number; comments: number; reportsInRange: number; openReports: number; hiddenPosts: number }
  learning: {
    topics: number
    lessons: number
    quizzes: number
    projectTasks: number
    milestones: number
    coursesCompleted: number
    projectsCompleted: number
    studySessions: number
    studyMinutes: number
    enrollments: number
    submissions: number
  }
  ai: { requests: number; failed: number; users: number; totalTokens: number | null; requestsWithTokenCounts: number; estimatedCostUsd: number | null }
  notifications: { created: number; read: number; emailed: number; byCategory: Record<string, number> }
}

export interface UserSummary {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
  careerPath: string | null
  role: Role
  status: 'active' | 'suspended'
  createdAt: string
  lastLoginAt: string | null
}

export interface UserDetail {
  user: UserSummary & {
    experienceLevel: string | null
    emailVerified: boolean
    portfolioPublic: boolean
    suspension: { reason: string; at: string; by: string | null } | null
    isSelf: boolean
  }
  activity: {
    careersFollowed: number
    topicsCompleted: number
    coursesEnrolled: number
    quizzesSubmitted: number
    projectsStarted: number
    projectsCompleted: number
    submissions: number
    posts: number
    comments: number
    reportsFiled: number
    reportsAgainst: { open: number; actioned: number; dismissed: number }
    activeSessions: number
    currentStreak: number
    longestStreak: number
    lastLearningAt: string | null
  }
  history: Array<{ id: string; action: string; actorRole: string; metadata: Record<string, unknown>; createdAt: string }>
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface AuditEntry {
  id: string
  actor: { id: string; name: string } | null
  actorRole: string
  action: string
  targetType: string
  targetId: string
  metadata: Record<string, unknown>
  createdAt: string
}

export interface AIUsageView {
  range: { from: string; to: string }
  configured: boolean
  provider: string | null
  providerLabel: string | null
  model: string | null
  pricesConfigured: boolean
  problem: string | null
  limits: { maxInputChars: number; historyMessages: number; dailyMessages: number; dailyAssessments: number }
  usage: Array<{
    feature: string
    provider: string
    model: string
    requests: number
    failed: number
    users: number
    inputTokens: number | null
    outputTokens: number | null
    requestsWithTokenCounts: number
    estimatedCostUsd: number | null
    requestsWithCostEstimate: number
    avgLatencyMs: number
  }>
  failures: Array<{ feature: string; errorCode: string; count: number; lastAt: string }>
}

export interface PlatformSettings {
  announcement: { active: boolean; message: string; tone: 'info' | 'success' | 'warning'; linkUrl: string | null; linkLabel: string | null }
  maintenance: { active: boolean; message: string }
  communityRules: string[]
  customRules: boolean
  moderation: { autoHoldReports: number }
  updatedAt: string | null
}

/* ---------- Careers ---------- */

export interface CareerListItem {
  slug: string
  title: string
  field: string
  status: 'published' | 'draft'
  managedBy: ManagedBy
  stages: number
  topics: number
  roadmapVersion: number | null
  learners: number
  updatedAt: string | null
}

export interface TopicEdit {
  key: string
  title: string
  summary: string
  why: string
  prerequisites: string[]
  concepts: string[]
  outcome: string
  hours: number
  optional: boolean
  formerKeys: string[]
}

export interface StageEdit {
  key: string
  title: string
  level: 'foundation' | 'intermediate' | 'advanced'
  description: string
  objectives: string[]
  skills: string[]
  technologies: string[]
  exercises: string[]
  outcomes: string[]
  checkpoint: string
  topics: TopicEdit[]
}

export interface CareerProfileEdit {
  slug: string
  title: string
  field: string
  tagline: string
  summary: string
  overview: string[]
  dayToDay: string
  responsibilities: string[]
  skills: { core: string[]; professional: string[] }
  technologies: Array<{ group: string; items: string[] }>
  prerequisites: string[]
  roles: Array<{ title: string; level: 'Entry' | 'Mid' | 'Senior' }>
  industries: string[]
  goodFit: string[]
  difficulty: 1 | 2 | 3
  duration: { label: string; minMonths: number; maxMonths: number }
  related: string[]
}

export interface CareerAdminDetail {
  career: CareerProfileEdit & { status: 'published' | 'draft'; managedBy: ManagedBy; hasAuthoredContent: boolean }
  roadmap: { version: number | null; updatedAt: string | null; stages: StageEdit[]; retiredTopicKeys: string[] }
  usage: { learners: number; topics: Record<string, { completions: number; links: Array<{ type: string; slug: string; title: string }> }> }
  warnings: string[]
}

/* ---------- Learning content ---------- */

export interface TopicRef {
  career: string
  topicKey: string
}

export interface AdminResource {
  slug: string
  title: string
  description: string
  url: string
  imageUrl: string | null
  provider: string
  type: string
  category: string
  difficulty: string
  pricing: string
  language: string
  duration: string | null
  technologies: string[]
  careers: string[]
  topics: TopicRef[]
  status: PublicationStatus
  managedBy: ManagedBy
  verification: { status: string; httpStatus: number | null; finalUrl: string | null; note: string | null; checkedAt: string | null }
  updatedAt: string
}

export interface LessonEdit {
  key: string
  title: string
  url: string
  summary: string | null
  topics: TopicRef[]
}
export interface ModuleEdit {
  key: string
  title: string
  summary: string | null
  lessons: LessonEdit[]
}

export interface AdminCourse {
  slug: string
  title: string
  description: string
  provider: string
  arrangedBy: 'provider' | 'cairn'
  url: string
  imageUrl: string | null
  careers: string[]
  technologies: string[]
  difficulty: string
  pricing: string
  language: string
  duration: string | null
  objectives: string[]
  moduleCount: number
  lessonCount: number
  modules: ModuleEdit[]
  status: PublicationStatus
  managedBy: ManagedBy
  updatedAt: string
}

export interface QuestionEdit {
  key: string
  type: 'single' | 'multiple' | 'true-false'
  prompt: string
  code: { language: string; source: string } | null
  options: Array<{ key: string; text: string }>
  answer: string[]
  explanation: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  topic: TopicRef & { title?: string }
}

export interface AdminQuiz {
  slug: string
  title: string
  description: string
  kind: 'topic' | 'stage' | 'technology' | 'career' | 'general'
  careers: string[]
  technologies: string[]
  stage: { career: string; stageKey: string; title?: string } | null
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  minutes: number
  passingScore: number
  instructions: string[]
  questions: QuestionEdit[]
  questionCount: number
  status: PublicationStatus
  managedBy: ManagedBy
  updatedAt: string
}

export interface QuizListItem {
  slug: string
  title: string
  kind: string
  careers: string[]
  difficulty: string
  status: PublicationStatus
  managedBy: ManagedBy
  questionCount: number
  attempts: number
  updatedAt: string
}

export interface MilestoneEdit {
  key: string
  title: string
  summary: string
  guidance: string[]
  tasks: Array<{ key: string; title: string; detail: string | null }>
}

export interface AdminProject {
  slug: string
  title: string
  summary: string
  overview: string
  problem: string
  career: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  hours: number
  skills: string[]
  technologies: string[]
  objectives: string[]
  features: string[]
  technicalRequirements: string[]
  stack: string[]
  deliverables: string[]
  acceptanceCriteria: string[]
  prerequisites: string[]
  stages: Array<{ career: string; stageKey: string; title?: string }>
  topics: Array<TopicRef & { title?: string }>
  resources: string[]
  milestones: MilestoneEdit[]
  taskCount: number
  status: PublicationStatus
  managedBy: ManagedBy
  learners: number
  updatedAt: string
}

export interface ProjectListItem {
  slug: string
  title: string
  career: string
  difficulty: string
  hours: number
  status: PublicationStatus
  managedBy: ManagedBy
  taskCount: number
  learners: number
  updatedAt: string
}
