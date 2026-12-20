import { api } from '@/lib/api'

export interface Allowance {
  limit: number
  used: number
  remaining: number
  resetsAt: string
}

/** Whether the server has an AI provider set up, and the learner's daily allowances. */
export type AIStatus =
  | { available: false; provider: null; model: null; assistant: null; discovery: null; maxInputChars: null }
  | { available: true; provider: string; model: string; assistant: Allowance; discovery: Allowance; maxInputChars: number }

export const aiApi = {
  status: (signal?: AbortSignal) => api<AIStatus>('/ai/status', { signal }),
}
