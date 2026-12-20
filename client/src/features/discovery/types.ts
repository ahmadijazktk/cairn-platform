/** Shapes returned by the API (server/src/modules/discovery). */

export interface QuestionOption {
  value: string
  label: string
  description: string | null
}

export interface Question {
  key: string
  type: 'single' | 'multi' | 'text'
  prompt: string
  help?: string
  options: QuestionOption[]
  min?: number
  max?: number
  maxLength?: number
  required: boolean
}

export interface QuestionStep {
  key: string
  title: string
  intro: string
  questions: Question[]
}

export interface Questionnaire {
  version: number
  steps: QuestionStep[]
}

export type Answers = Record<string, string | string[]>

export interface Assessment {
  id: string
  status: 'draft' | 'submitted'
  questionnaireVersion: number
  answers: Answers
  step: number
  createdAt: string
  updatedAt: string
  submittedAt: string | null
  resultId: string | null
}

export type Band = 'strong' | 'good' | 'possible'

export interface CareerResult {
  id: string
  assessmentId: string
  createdAt: string
  /** "ai": reasons written by the AI provider; "rules": written by CAIRN's own rules. */
  source: 'ai' | 'rules'
  aiStatus: 'used' | 'not-configured' | 'limit' | 'error' | 'invalid'
  provider: string | null
  model: string | null
  summary: string
  answerSummary: Array<{ question: string; answer: string }>
  primary: {
    career: string
    title: string
    band: Band
    why: string
    matchingInterests: string[]
    existingSkills: string[]
    skillsToDevelop: string[]
    challenges: string[]
    startingPoint: string
  }
  alternatives: Array<{
    career: string
    title: string
    band: Band
    why: string
    difference: string
    sharedStrengths: string[]
    startTopic: { topicKey: string; title: string } | null
  }>
  nextSteps: {
    technologies: string[]
    topics: Array<{ career: string; topicKey: string; title: string; stageTitle: string }>
    resources: Array<{ slug: string; title: string; url: string; provider: string; type: string }>
    projects: Array<{ slug: string; title: string; difficulty: string; hours: number }>
  }
  ranking: Array<{ career: string; title: string; score: number; band: Band }>
}

export interface AssessmentListItem extends Omit<Assessment, 'answers'> {
  result: {
    id: string
    source: 'ai' | 'rules'
    createdAt: string
    primary: { career: string; title: string }
    alternatives: Array<{ career: string; title: string }>
  } | null
}

export interface DiscoverySummary {
  draftId: string | null
  latest: {
    assessmentId: string
    createdAt: string
    source: 'ai' | 'rules'
    primary: { career: string; title: string }
    alternatives: Array<{ career: string; title: string }>
  } | null
}

export const bandLabels: Record<Band, string> = { strong: 'Strong match', good: 'Good match', possible: 'Worth exploring' }
