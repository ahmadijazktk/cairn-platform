import { api } from '@/lib/api'
import type { NextReminder } from '@/features/progress/types'

/** Shapes returned by the API (server/src/modules/notifications). */
export type NotificationCategory = 'community' | 'learning' | 'achievements' | 'reminders' | 'weeklySummary' | 'partners' | 'account'

export interface AppNotification {
  id: string
  category: NotificationCategory
  type: string
  title: string
  message: string
  link: string | null
  actor: { id: string; name: string; avatarUrl: string | null } | null
  read: boolean
  emailed: boolean
  createdAt: string
}

export interface NotificationPage {
  notifications: AppNotification[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
  unread: number
}

export type PreferenceKey = 'community' | 'learning' | 'achievements' | 'reminders' | 'weeklySummary' | 'partners' | 'email'

export interface Preferences {
  notifications: Record<PreferenceKey, boolean>
  reminder: { enabled: boolean; time: string; days: number[] }
  timezone: string | null
  emailAvailable: boolean
  nextReminder: NextReminder | null
}

export interface PreferencesInput {
  notifications?: Partial<Record<PreferenceKey, boolean>>
  reminder?: Partial<Preferences['reminder']>
  timezone?: string
}

export const notificationsApi = {
  list: (page: number, filter: 'all' | 'unread', signal?: AbortSignal) => api<NotificationPage>(`/notifications?page=${page}&filter=${filter}`, { signal }),
  unreadCount: (signal?: AbortSignal) => api<{ unread: number }>('/notifications/unread-count', { signal }),
  setRead: (id: string, read: boolean) => api<{ unread: number }>(`/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: { read } }),
  readAll: () => api<{ unread: number }>('/notifications/read-all', { method: 'POST' }),
  remove: (id: string) => api<{ unread: number }>(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clearRead: () => api<{ unread: number }>('/notifications/read', { method: 'DELETE' }),
  preferences: (signal?: AbortSignal) => api<Preferences>('/notifications/preferences', { signal }),
  savePreferences: (input: PreferencesInput) => api<Preferences>('/notifications/preferences', { method: 'PUT', body: input }),
}
