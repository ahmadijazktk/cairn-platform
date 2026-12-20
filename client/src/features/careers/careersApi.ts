import type { User } from '@/features/auth/types'
import { api } from '@/lib/api'
import { createResourceCache } from '@/lib/resourceCache'
import type { StartingLevel, WeeklyPace } from './taxonomy'
import type { CareerDetail, CareerSummary, RoadmapProgress, RoadmapResponse, RoadmapSummary } from './types'

const enc = encodeURIComponent

export const careersApi = {
  list: () => api<{ careers: CareerSummary[] }>('/careers').then((res) => res.careers),
  detail: (slug: string) => api<{ career: CareerDetail }>(`/careers/${enc(slug)}`).then((res) => res.career),
  roadmap: (slug: string) => api<RoadmapResponse>(`/roadmaps/${enc(slug)}`),
  selectPrimary: (slug: string | null) => api<{ user: User }>('/careers/primary', { method: 'PUT', body: { slug } }),
  progress: (slug: string, signal?: AbortSignal) =>
    api<{ progress: RoadmapProgress }>(`/progress/${enc(slug)}`, { signal }).then((res) => res.progress),
  listProgress: (signal?: AbortSignal) =>
    api<{ progress: RoadmapSummary[] }>('/progress', { signal }).then((res) => res.progress),
  complete: (slug: string, topicKey: string) =>
    api<{ progress: RoadmapProgress }>(`/progress/${enc(slug)}/topics/${enc(topicKey)}`, { method: 'PUT' }).then(
      (res) => res.progress,
    ),
  uncomplete: (slug: string, topicKey: string) =>
    api<{ progress: RoadmapProgress }>(`/progress/${enc(slug)}/topics/${enc(topicKey)}`, { method: 'DELETE' }).then(
      (res) => res.progress,
    ),
  savePreferences: (slug: string, preferences: { startingLevel?: StartingLevel | null; weeklyPace?: WeeklyPace | null }) =>
    api<{ progress: RoadmapProgress }>(`/progress/${enc(slug)}/preferences`, { method: 'PATCH', body: preferences }).then(
      (res) => res.progress,
    ),
}

/*
 * Career content is the same for everyone and changes only with a release, so
 * it is cached for the session. Progress is personal and always fetched fresh.
 */
const listCache = createResourceCache(() => careersApi.list())
const detailCache = createResourceCache((slug) => careersApi.detail(slug))
const roadmapCache = createResourceCache((slug) => careersApi.roadmap(slug))

/** All career summaries, in display order. */
export const useCareers = () => listCache.useResource('all')
export const useCareerDetail = (slug: string | null) => detailCache.useResource(slug)
export const useRoadmapContent = (slug: string | null) => roadmapCache.useResource(slug)

/** A career's summary from the cached list, for places that only need its name or tagline. */
export function useCareerSummary(slug: string | null | undefined) {
  const careers = useCareers()
  const career = careers.data?.find((item) => item.slug === slug) ?? null
  return { ...careers, career }
}
