import { ApiError } from '@/lib/api'
import { useQuery } from '@/lib/useQuery'
import type { TopicRef } from './types'

/** Roadmap topic links are edited as `career/topic-key`, one per line. */
export const topicLines = (refs: TopicRef[]) => refs.map((r) => `${r.career}/${r.topicKey}`)
export function parseTopicLines(lines: string[]): TopicRef[] {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [career = '', topicKey = ''] = l.split('/')
      return { career: career.trim(), topicKey: topicKey.trim() }
    })
}

/** The server's message plus any per-field details, for an editor's alert. */
export function errorText(err: unknown) {
  if (err instanceof ApiError) {
    const fields = Object.entries(err.fieldErrors)
    return fields.length ? `${err.message} ${fields.map(([k, v]) => `${k}: ${v}`).join(' ')}` : err.message
  }
  return 'That didn’t save. Please try again.'
}

export const nullable = (value: string) => (value.trim() ? value.trim() : null)
export const KEY_HINT = 'Lowercase letters, numbers and hyphens. It can’t be changed later.'

/** Loads an item for editing, or resolves to null for "new". */
export function useEditable<T>(kind: string, slug: string, load: (slug: string, signal: AbortSignal) => Promise<T>) {
  return useQuery<T | null>(slug === 'new' ? `${kind}:new` : `${kind}:${slug}`, (signal) => (slug === 'new' ? Promise.resolve(null) : load(slug, signal)))
}
