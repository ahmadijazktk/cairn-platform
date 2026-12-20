import { api } from '@/lib/api'
import type { AnswerSheet, Attempt, AttemptHistory, AttemptReview, Insights, QuizDetail, QuizList, QuizProgress, RoadmapQuizzes } from './types'

const enc = encodeURIComponent
const sheetBody = (sheet: AnswerSheet) => ({
  answers: Object.entries(sheet)
    .filter(([, selected]) => selected.length > 0)
    .map(([questionKey, selected]) => ({ questionKey, selected })),
})

export const quizzesApi = {
  /** `query` is a URLSearchParams string: q, path, tech, topic, level, kind. */
  list: (query: string, signal?: AbortSignal) => api<QuizList>(`/quizzes${query ? `?${query}` : ''}`, { signal }),
  detail: (slug: string, signal?: AbortSignal) => api<{ quiz: QuizDetail; progress: QuizProgress | null }>(`/quizzes/${enc(slug)}`, { signal }),
  roadmap: (career: string, signal?: AbortSignal) => api<RoadmapQuizzes>(`/quizzes/roadmap/${enc(career)}`, { signal }),
  start: (slug: string) => api<{ attempt: Attempt; resumed: boolean }>(`/quizzes/${enc(slug)}/attempts`, { method: 'POST' }),
  attempt: (id: string, signal?: AbortSignal) => api<AttemptReview>(`/quiz-attempts/${enc(id)}`, { signal }),
  save: (id: string, sheet: AnswerSheet) =>
    api<{ saved: number; savedAt: string }>(`/quiz-attempts/${enc(id)}/answers`, { method: 'PUT', body: sheetBody(sheet) }),
  submit: (id: string, sheet: AnswerSheet) => api<AttemptReview>(`/quiz-attempts/${enc(id)}/submit`, { method: 'POST', body: sheetBody(sheet) }),
  discard: (id: string) => api<void>(`/quiz-attempts/${enc(id)}`, { method: 'DELETE' }),
  history: (quiz?: string, signal?: AbortSignal) => api<AttemptHistory>(`/quiz-attempts${quiz ? `?quiz=${enc(quiz)}` : ''}`, { signal }),
  insights: (signal?: AbortSignal) => api<Insights>('/quiz-attempts/insights', { signal }),
}
