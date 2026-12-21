import type { Allowance } from '@/features/assistant/aiApi'

export type ExerciseType =
  | 'single-choice'
  | 'multi-choice'
  | 'true-false'
  | 'short-answer'
  | 'explain'
  | 'code'
  | 'complete-code'
  | 'predict-output'
  | 'debug'
  | 'scenario'
  | 'interview'
  | 'mini-challenge'
export type ExerciseFamily = 'conceptual' | 'coding' | 'debugging' | 'scenario' | 'interview' | 'challenge'
export type Difficulty = 'beginner' | 'intermediate' | 'advanced'
export type Focus = 'understanding' | 'application' | 'debugging' | 'problem-solving' | 'interview'
export type KeyCheck = 'independent' | 'executed' | 'unchecked' | 'none'

export interface PracticeStatus {
  ai: { available: true; provider: string; model: string; sets: Allowance; reviews: Allowance } | { available: false; provider: null; model: null; sets: null; reviews: null }
  codeRunner: boolean
  limits: { dailySets: number; dailyReviews: number }
}

export interface SourceTopic {
  key: string
  title: string
  done: boolean
}
export interface PracticeSources {
  primaryCareer: string | null
  careers: Array<{ slug: string; title: string; hasProgress: boolean }>
  roadmap: { career: string; stages: Array<{ key: string; title: string; topics: SourceTopic[] }> } | null
  courses: Array<{ slug: string; title: string; modules: Array<{ key: string; title: string; lessons: SourceTopic[] }> }>
}

export interface GenerateInput {
  manualTopics: string[]
  notes: string
  career: string | null
  roadmapTopics: string[]
  lessons: Array<{ course: string; lesson: string }>
  count: 5 | 10 | 15 | 20
  difficulty: Difficulty
  duration: 0 | 15 | 30 | 60
  families: ExerciseFamily[]
  focus: Focus
}

export interface SetSettings {
  count: number
  difficulty: Difficulty
  duration: number
  families: ExerciseFamily[]
  focus: Focus
}

export interface SetSummary {
  id: string
  title: string
  career: string | null
  origin: 'ai' | 'review'
  topics: Array<{ label: string; kind: 'manual' | 'roadmap' | 'lesson' | 'review' }>
  settings: SetSettings
  exerciseCount: number
  discarded: number
  saved: boolean
  createdAt: string
  updatedAt: string
}
export interface SetListItem extends SetSummary {
  runs: number
  inProgress: boolean
}
export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface Score {
  answered: number
  graded: number
  correct: number
  scorePercent: number | null
}

export interface SetDetail {
  set: SetSummary & {
    notes: string
    provider: string | null
    model: string | null
    exercises: Array<{ key: string; type: ExerciseType; title: string; topics: string[]; difficulty: Difficulty; minutes: number; keyCheck: KeyCheck }>
  }
  sessions: Array<Score & { id: string; status: 'in-progress' | 'completed'; startedAt: string; completedAt: string | null }>
}

export interface SessionListItem extends Score {
  id: string
  setId: string
  title: string
  status: 'in-progress' | 'completed'
  duration: number
  deadlineAt: string | null
  expired: boolean
  startedAt: string
  updatedAt: string
  completedAt: string | null
  total: number
}

export interface Feedback {
  summary: string
  didWell: string[]
  missing: string[]
  why: string
  betterApproach: string
  revise: string[]
}
export interface TestOutcome {
  call: string
  expected: string
  actual: string
  passed: boolean
  error: string
}
export interface Result {
  status: 'correct' | 'partial' | 'incorrect' | 'ungraded'
  score: number | null
  method: 'auto' | 'ai-review' | 'execution'
  feedback: Feedback
  tests: { passed: number; total: number; results: TestOutcome[] } | null
  gradedAt: string | null
}

export interface Answer {
  exerciseKey: string
  choices: string[]
  text: string
  code: string
  flagged: boolean
  hintsShown: number
  solutionShown: boolean
  seconds: number
  submittedAt: string | null
  result: Result | null
}

export interface Exercise {
  key: string
  type: ExerciseType
  title: string
  prompt: string
  instructions: string
  language: string | null
  starterCode: string | null
  options: Array<{ key: string; text: string }>
  topics: string[]
  difficulty: Difficulty
  minutes: number
  hintCount: number
  hints: string[]
  tests: Array<{ call: string; expected: string }>
  keyCheck: KeyCheck
  reveal: { answer: string[]; explanation: string; solution: string; criteria: string[] } | null
}

export interface SessionView {
  session: Score & {
    id: string
    setId: string
    title: string
    status: 'in-progress' | 'completed'
    duration: number
    deadlineAt: string | null
    startedAt: string
    completedAt: string | null
    current: number
  }
  set: { career: string | null; difficulty: Difficulty; origin: 'ai' | 'review'; provider: string | null; model: string | null }
  exercises: Exercise[]
  answers: Answer[]
  codeRunner: boolean
}

export interface SubmitResult {
  answer: Answer
  exercise: Exercise
  problem: string | null
}

export interface TopicView {
  topic: string
  attempts: number
  accuracy: number
  dueAt: string | null
  lastAt: string | null
}
export interface PracticeStats {
  sessions: { completed: number; inProgress: number }
  answered: number
  graded: number
  accuracy: number | null
  topicsPractised: number
  dueForReview: number
  strongest: TopicView[]
  needsWork: TopicView[]
  topics: TopicView[]
  byDifficulty: Array<{ difficulty: Difficulty; answered: number; accuracy: number | null }>
  overTime: Array<{ week: string; answered: number; accuracy: number | null }>
  recent: Array<{ id: string; title: string; completedAt: string | null; answered: number; total: number; scorePercent: number | null }>
  thresholds: { strongMinAttempts: number; weakMinAttempts: number }
}

export interface Recommendation {
  id: string
  kind: 'review-topic' | 'missed' | 'step-up' | 'from-progress' | 'mixed'
  title: string
  reason: string
  topics: string[]
  difficulty: Difficulty | null
  career: string | null
  roadmapTopics: string[]
}
