import type { Resource } from '@/features/resources/types'

export const quizLevels = ['beginner', 'intermediate', 'advanced'] as const
export type QuizLevel = (typeof quizLevels)[number]
export const quizKinds = ['topic', 'stage', 'technology', 'career', 'general'] as const
export type QuizKind = (typeof quizKinds)[number]
export type QuestionType = 'single' | 'multiple' | 'true-false'

export interface QuizTopic {
  career: string
  topicKey: string
  title: string
}

export interface QuizProgress {
  attempts: number
  best: number | null
  latest: { id: string; percent: number; passed: boolean; submittedAt: string } | null
  passed: boolean
  inProgressId: string | null
}

export interface QuizSummary {
  slug: string
  title: string
  description: string
  kind: QuizKind
  careers: string[]
  technologies: string[]
  stage: { career: string; stageKey: string; title: string } | null
  difficulty: QuizLevel
  minutes: number
  passingScore: number
  questionCount: number
  topics: QuizTopic[]
}

export interface QuizListItem extends QuizSummary {
  progress: QuizProgress | null
}

export interface QuizList {
  quizzes: QuizListItem[]
  total: number
  facets: { technologies: string[] }
}

export interface QuizDetail extends QuizSummary {
  instructions: string[]
}

export interface AttemptQuestion {
  key: string
  type: QuestionType
  prompt: string
  code: { language: string; source: string } | null
  options: { key: string; text: string }[]
  difficulty: QuizLevel
  topic: QuizTopic
  selected: string[]
  /** Only after submission. */
  answer: string[] | null
  explanation: string | null
  isCorrect: boolean | null
}

export interface Attempt {
  id: string
  quiz: { slug: string; title: string; passingScore: number }
  status: 'in-progress' | 'submitted'
  startedAt: string
  submittedAt: string | null
  questionCount: number
  score: { correct: number; total: number; percent: number } | null
  passed: boolean | null
  questions: AttemptQuestion[]
}

export interface RevisionTopic extends QuizTopic {
  missed: number
  resources: Resource[]
}

export interface AttemptReview {
  attempt: Attempt
  attemptNumber: number | null
  revision: RevisionTopic[]
}

export interface AttemptSummary {
  id: string
  quizSlug: string
  quizTitle: string
  status: 'in-progress' | 'submitted'
  startedAt: string
  submittedAt: string | null
  score: { correct: number; total: number; percent: number } | null
  passed: boolean | null
  passingScore: number
  attemptNumber: number | null
}

export interface AttemptHistory {
  attempts: AttemptSummary[]
  inProgress: AttemptSummary[]
}

export interface TopicPerformance extends QuizTopic {
  correct: number
  total: number
  percent: number
  quizzes: { slug: string; title: string }[]
}

export interface Insights {
  attempts: number
  quizzesTaken: number
  topics: TopicPerformance[]
  strong: TopicPerformance[]
  needsRevision: TopicPerformance[]
  repeatedMistakes: {
    quizSlug: string
    quizTitle: string
    questionKey: string
    prompt: string
    topic: QuizTopic
    times: number
    correctLatest: boolean
  }[]
  technologies: { technology: string; quizzes: number; attempts: number; latestAverage: number; firstAverage: number }[]
  suggestions: string[]
  revisionResources: (QuizTopic & { resources: Resource[] })[]
}

export interface RoadmapQuizzes {
  topics: Record<string, { slug: string; title: string; questions: number }[]>
  stages: Record<string, { slug: string; title: string; questionCount: number; difficulty: QuizLevel }[]>
  progress: Record<string, QuizProgress>
  topicResults: Record<string, { correct: number; total: number; percent: number }>
}

export interface QuizDashboard {
  completed: number
  attempts: number
  passed: number
  recent: AttemptSummary[]
  inProgress: AttemptSummary[]
  bestRecent: AttemptSummary | null
  needsRevision: (Omit<TopicPerformance, 'quizzes'> & { quiz: { slug: string; title: string } | null })[]
  recommended: QuizSummary[]
}

export type AnswerSheet = Record<string, string[]>
