import { api } from '@/lib/api'

/** Shapes returned by the API (server/src/modules/partners/partners.service.ts). */
export interface PartnerMember {
  id: string
  name: string
  avatarUrl: string | null
  career: { slug: string; title: string } | null
}

export interface SharedProgress {
  currentStreak: number
  longestStreak: number
  activeToday: boolean
  lastActiveDate: string | null
  week: { activeDays: number; activities: number; goal: { met: boolean; targetsMet: number; targets: number } | null }
}

export interface ActivePartner {
  id: string
  partner: PartnerMember
  since: string
  iShare: boolean
  theyShare: boolean
  progress: SharedProgress | null
  encouragedToday: boolean
}

export interface PartnerRequest {
  id: string
  member: PartnerMember
  message: string
  createdAt: string
}

export interface PartnersData {
  active: ActivePartner[]
  incoming: PartnerRequest[]
  outgoing: PartnerRequest[]
  limit: number
}

export type PartnerState = { state: 'none' | 'outgoing' | 'incoming' | 'active'; id: string | null }

export const partnersApi = {
  list: (signal?: AbortSignal) => api<PartnersData>('/partners', { signal }),
  with: (memberId: string, signal?: AbortSignal) => api<PartnerState>(`/partners/with/${encodeURIComponent(memberId)}`, { signal }),
  request: (memberId: string, message: string) => api<PartnerState>('/partners/requests', { method: 'POST', body: { memberId, message } }),
  accept: (id: string) => api<PartnersData>(`/partners/${encodeURIComponent(id)}/accept`, { method: 'POST' }),
  decline: (id: string) => api<PartnersData>(`/partners/${encodeURIComponent(id)}/decline`, { method: 'POST' }),
  end: (id: string) => api<PartnersData>(`/partners/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  share: (id: string, share: boolean) => api<PartnersData>(`/partners/${encodeURIComponent(id)}/sharing`, { method: 'PUT', body: { share } }),
  encourage: (id: string, message: string) => api<PartnersData>(`/partners/${encodeURIComponent(id)}/encourage`, { method: 'POST', body: { message } }),
}
