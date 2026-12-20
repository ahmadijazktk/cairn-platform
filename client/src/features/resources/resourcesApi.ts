import { api } from '@/lib/api'
import { createResourceCache } from '@/lib/resourceCache'
import type { Resource, ResourcePage, RoadmapLearning, SavedResource } from './types'

const enc = encodeURIComponent

export const resourcesApi = {
  /** `query` is a URLSearchParams string: q, path, tech, level, type, lang, price, sort, page, pageSize. */
  list: (query: string, signal?: AbortSignal) => api<ResourcePage>(`/resources${query ? `?${query}` : ''}`, { signal }),
  roadmap: (career: string) => api<RoadmapLearning>(`/resources/roadmap/${enc(career)}`),
  forTopic: (career: string, topicKey: string) =>
    api<{ resources: Resource[] }>(`/resources/topic/${enc(career)}/${enc(topicKey)}`).then((res) => res.resources),
  bookmarks: (signal?: AbortSignal) =>
    api<{ bookmarks: SavedResource[] }>('/bookmarks', { signal }).then((res) => res.bookmarks),
  bookmarkSlugs: () => api<{ slugs: string[] }>('/bookmarks/slugs').then((res) => res.slugs),
  save: (slug: string) => api<{ saved: true }>(`/bookmarks/${enc(slug)}`, { method: 'PUT' }),
  unsave: (slug: string) => api<{ saved: false }>(`/bookmarks/${enc(slug)}`, { method: 'DELETE' }),
}

/* Recommendations are the same for everyone, so each roadmap's set is fetched once per session. */
const roadmapCache = createResourceCache((career) => resourcesApi.roadmap(career))
export const useRoadmapLearning = (career: string | null) => roadmapCache.useResource(career)
