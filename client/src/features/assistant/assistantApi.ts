import { routes } from '@/config/site'
import { api } from '@/lib/api'
import type { AssistantMode, Conversation, ConversationContext, Message, Suggestion } from './types'

const enc = encodeURIComponent
type ContextInput = Partial<ConversationContext>

export const assistantApi = {
  list: (signal?: AbortSignal) => api<{ conversations: Conversation[] }>('/assistant/conversations', { signal }),
  create: (body: { mode: AssistantMode; context: ContextInput; title?: string }) =>
    api<{ conversation: Conversation }>('/assistant/conversations', { method: 'POST', body }),
  get: (id: string, signal?: AbortSignal) => api<{ conversation: Conversation; messages: Message[] }>(`/assistant/conversations/${enc(id)}`, { signal }),
  rename: (id: string, title: string) => api<{ conversation: Conversation }>(`/assistant/conversations/${enc(id)}`, { method: 'PATCH', body: { title } }),
  remove: (id: string) => api<void>(`/assistant/conversations/${enc(id)}`, { method: 'DELETE' }),
  send: (id: string, content: string, mode: AssistantMode) =>
    api<{ conversation: Conversation; messages: Message[] }>(`/assistant/conversations/${enc(id)}/messages`, { method: 'POST', body: { content, mode } }),
  suggestions: (refs: { career?: string; topic?: string; project?: string; quizAttempt?: string }, signal?: AbortSignal) => {
    const q = new URLSearchParams(Object.entries(refs).filter((e): e is [string, string] => Boolean(e[1])))
    return api<{ suggestions: Suggestion[] }>(`/assistant/suggestions${q.size ? `?${q}` : ''}`, { signal })
  },
}

/** A link into the assistant that opens a new conversation about one thing in CAIRN. */
export function assistantLink(params: { mode?: AssistantMode; career?: string; topic?: string; project?: string; quizAttempt?: string; prompt?: string }) {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])))
  return `${routes.assistant}?${q}`
}
