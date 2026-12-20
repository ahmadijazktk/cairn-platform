import { api } from '@/lib/api'
import type { Answers, Assessment, AssessmentListItem, CareerResult, Questionnaire } from './types'

const enc = encodeURIComponent

export const discoveryApi = {
  questionnaire: (signal?: AbortSignal) => api<Questionnaire>('/discovery/questionnaire', { signal }),
  list: (signal?: AbortSignal) => api<{ assessments: AssessmentListItem[] }>('/discovery/assessments', { signal }),
  start: (prefill: boolean) => api<{ assessment: Assessment }>('/discovery/assessments', { method: 'POST', body: { prefill } }),
  get: (id: string, signal?: AbortSignal) => api<{ assessment: Assessment; result: CareerResult | null }>(`/discovery/assessments/${enc(id)}`, { signal }),
  save: (id: string, answers: Answers, step?: number) =>
    api<{ assessment: Assessment }>(`/discovery/assessments/${enc(id)}`, { method: 'PATCH', body: { answers, step } }),
  submit: (id: string) => api<{ assessment: Assessment; result: CareerResult }>(`/discovery/assessments/${enc(id)}/submit`, { method: 'POST' }),
  explain: (id: string) => api<{ assessment: Assessment; result: CareerResult }>(`/discovery/assessments/${enc(id)}/explain`, { method: 'POST' }),
  discard: (id: string) => api<void>(`/discovery/assessments/${enc(id)}`, { method: 'DELETE' }),
}
