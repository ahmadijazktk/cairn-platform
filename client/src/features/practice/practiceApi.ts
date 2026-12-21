import { api } from '@/lib/api'
import type {
  Answer,
  Difficulty,
  ExerciseFamily,
  ExerciseType,
  Focus,
  GenerateInput,
  KeyCheck,
  Paged,
  PracticeSources,
  PracticeStats,
  PracticeStatus,
  Recommendation,
  SessionListItem,
  SessionView,
  SetDetail,
  SetListItem,
  SetSummary,
  SubmitResult,
} from './types'

const base = '/practice'
const q = (params: Record<string, string | number | boolean | null | undefined>) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== '') s.set(k, String(v))
  const text = s.toString()
  return text ? `?${text}` : ''
}

export interface DraftPatch {
  current?: number
  answer?: { key: string; choices?: string[]; text?: string; code?: string; flagged?: boolean; seconds?: number }
}

export const practiceApi = {
  status: (signal?: AbortSignal) => api<PracticeStatus>(`${base}/status`, { signal }),
  sources: (career: string | null, signal?: AbortSignal) => api<PracticeSources>(`${base}/sources${q({ career })}`, { signal }),
  generate: (input: GenerateInput) => api<{ setId: string; reused: boolean }>(`${base}/sets/generate`, { method: 'POST', body: input }),
  reviewSet: () => api<{ setId: string }>(`${base}/sets/review`, { method: 'POST' }),
  sets: (opts: { saved?: boolean; page?: number }, signal?: AbortSignal) => api<Paged<SetListItem>>(`${base}/sets${q({ saved: opts.saved || null, page: opts.page })}`, { signal }),
  set: (id: string, signal?: AbortSignal) => api<SetDetail>(`${base}/sets/${id}`, { signal }),
  updateSet: (id: string, patch: { title?: string; saved?: boolean }) => api<{ set: SetSummary }>(`${base}/sets/${id}`, { method: 'PATCH', body: patch }),
  deleteSet: (id: string) => api<void>(`${base}/sets/${id}`, { method: 'DELETE' }),
  start: (setId: string, fresh = false) => api<{ sessionId: string; resumed: boolean }>(`${base}/sets/${setId}/sessions`, { method: 'POST', body: { fresh } }),
  sessions: (opts: { status?: 'in-progress' | 'completed'; page?: number }, signal?: AbortSignal) =>
    api<Paged<SessionListItem>>(`${base}/sessions${q({ status: opts.status, page: opts.page })}`, { signal }),
  session: (id: string, signal?: AbortSignal) => api<SessionView>(`${base}/sessions/${id}`, { signal }),
  saveDraft: (id: string, patch: DraftPatch) => api<{ saved: true }>(`${base}/sessions/${id}`, { method: 'PATCH', body: patch }),
  hint: (id: string, key: string) => api<{ hints: string[]; hintCount: number }>(`${base}/sessions/${id}/answers/${key}/hint`, { method: 'POST' }),
  solution: (id: string, key: string) => api<{ exercise: SubmitResult['exercise'] }>(`${base}/sessions/${id}/answers/${key}/solution`, { method: 'POST' }),
  submit: (id: string, key: string, answer: Pick<Answer, 'choices' | 'text' | 'code'> & { seconds?: number }) =>
    api<SubmitResult>(`${base}/sessions/${id}/answers/${key}/submit`, { method: 'POST', body: answer }),
  regrade: (id: string, key: string) => api<SubmitResult>(`${base}/sessions/${id}/answers/${key}/regrade`, { method: 'POST' }),
  finish: (id: string) => api<SessionView>(`${base}/sessions/${id}/finish`, { method: 'POST' }),
  stats: (signal?: AbortSignal) => api<PracticeStats>(`${base}/stats`, { signal }),
  recommendations: (signal?: AbortSignal) => api<{ recommendations: Recommendation[] }>(`${base}/recommendations`, { signal }),
}

export const practiceRoutes = {
  home: '/dashboard/practice',
  create: '/dashboard/practice/new',
  set: (id: string) => `/dashboard/practice/sets/${id}`,
  session: (id: string) => `/dashboard/practice/sessions/${id}`,
}

/* ---------- Labels ---------- */

export const difficultyLabels: Record<Difficulty, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

export const familyMeta: Record<ExerciseFamily, { label: string; detail: string }> = {
  conceptual: { label: 'Conceptual', detail: 'Multiple choice, true or false, short answers and explanations' },
  coding: { label: 'Coding', detail: 'Write or complete code, predict output, functions and data structures' },
  debugging: { label: 'Debugging', detail: 'Find, explain and fix a real bug' },
  scenario: { label: 'Practical scenarios', detail: 'Handle a realistic work situation' },
  interview: { label: 'Interview questions', detail: 'The questions interviewers ask, with what they look for' },
  challenge: { label: 'Mini challenges', detail: 'Small tasks that combine several topics' },
}
export const families = Object.keys(familyMeta) as ExerciseFamily[]

export const focusMeta: Record<Focus, string> = {
  understanding: 'Understanding',
  application: 'Application',
  debugging: 'Debugging',
  'problem-solving': 'Problem solving',
  interview: 'Interview prep',
}

export const typeLabels: Record<ExerciseType, string> = {
  'single-choice': 'Multiple choice',
  'multi-choice': 'Select all that apply',
  'true-false': 'True or false',
  'short-answer': 'Short answer',
  explain: 'Explain',
  code: 'Write code',
  'complete-code': 'Complete the code',
  'predict-output': 'Predict the output',
  debug: 'Debug',
  scenario: 'Scenario',
  interview: 'Interview',
  'mini-challenge': 'Mini challenge',
}

export const keyCheckLabels: Record<KeyCheck, string | null> = {
  independent: 'Answer key confirmed by a second, independent AI check',
  executed: 'Expected output taken from a real run in the code sandbox',
  unchecked: 'Answer key not independently checked: the check was unavailable',
  none: null,
}

export const durationLabel = (minutes: number) => (minutes ? `${minutes} min` : 'Untimed')

/**
 * Balanced defaults per career: code-heavy careers practise code; design,
 * security, testing and operations careers lean on scenarios and debugging
 * rather than programming. The learner can change any of it.
 */
const careerDefaults: Record<string, ExerciseFamily[]> = {
  'frontend-development': ['conceptual', 'coding', 'debugging'],
  'backend-development': ['conceptual', 'coding', 'debugging'],
  'full-stack-development': ['conceptual', 'coding', 'debugging'],
  'mobile-app-development': ['conceptual', 'coding', 'debugging'],
  'game-development': ['conceptual', 'coding', 'debugging'],
  'ai-machine-learning': ['conceptual', 'coding', 'scenario'],
  'data-science': ['conceptual', 'coding', 'scenario'],
  'data-engineering': ['conceptual', 'coding', 'scenario'],
  devops: ['conceptual', 'scenario', 'debugging'],
  'cloud-computing': ['conceptual', 'scenario', 'debugging'],
  cybersecurity: ['conceptual', 'scenario', 'debugging'],
  'qa-software-testing': ['conceptual', 'scenario', 'debugging'],
  'ui-ux-design': ['conceptual', 'scenario'],
}
export const defaultFamilies = (career: string | null): ExerciseFamily[] => (career && careerDefaults[career]) || ['conceptual', 'scenario']

export const codeAnswerTypes = new Set<ExerciseType>(['code', 'complete-code', 'debug'])
export const choiceTypes = new Set<ExerciseType>(['single-choice', 'multi-choice', 'true-false'])

export function isUnanswered(type: ExerciseType, a: Pick<Answer, 'choices' | 'text' | 'code'>) {
  if (choiceTypes.has(type)) return a.choices.length === 0
  return (codeAnswerTypes.has(type) ? a.code : a.text).trim() === ''
}
