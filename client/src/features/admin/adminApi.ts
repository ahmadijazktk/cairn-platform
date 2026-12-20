import { api } from '@/lib/api'
import type { Role } from '@/features/auth/types'
import type {
  AdminCourse,
  AdminProject,
  AdminQuiz,
  AdminResource,
  AIUsageView,
  AuditEntry,
  CareerAdminDetail,
  CareerListItem,
  Paged,
  PlatformSettings,
  PlatformStats,
  ProjectListItem,
  PublicationStatus,
  QuizListItem,
  UserDetail,
  UserSummary,
} from './types'

const qs = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') search.set(k, String(v))
  const s = search.toString()
  return s ? `?${s}` : ''
}

export interface Range {
  from: string
  to: string
}

export const adminApi = {
  stats: (range: Range, signal?: AbortSignal) => api<PlatformStats>(`/admin/stats${qs({ ...range })}`, { signal }),
  aiUsage: (range: Range, signal?: AbortSignal) => api<AIUsageView>(`/admin/ai/usage${qs({ ...range })}`, { signal }),

  users: (params: { q?: string; role?: string; status?: string; page: number }, signal?: AbortSignal) => api<Paged<UserSummary>>(`/admin/users${qs(params)}`, { signal }),
  user: (id: string, signal?: AbortSignal) => api<UserDetail>(`/admin/users/${id}`, { signal }),
  setRole: (id: string, role: Role) => api<UserDetail>(`/admin/users/${id}/role`, { method: 'PUT', body: { role } }),
  setUserStatus: (id: string, status: 'active' | 'suspended', reason: string) => api<UserDetail>(`/admin/users/${id}/status`, { method: 'PUT', body: { status, reason } }),

  audit: (params: { action?: string; targetType?: string; targetId?: string; from?: string; to?: string; page: number }, signal?: AbortSignal) =>
    api<Paged<AuditEntry> & { actions: string[] }>(`/admin/audit${qs(params)}`, { signal }),

  settings: (signal?: AbortSignal) => api<{ settings: PlatformSettings }>('/admin/settings', { signal }),
  saveSettings: (input: Omit<PlatformSettings, 'customRules' | 'updatedAt'>) => api<{ settings: PlatformSettings }>('/admin/settings', { method: 'PUT', body: input }),

  careers: (signal?: AbortSignal) => api<{ items: CareerListItem[] }>('/admin/careers', { signal }),
  career: (slug: string, signal?: AbortSignal) => api<CareerAdminDetail>(`/admin/careers/${slug}`, { signal }),
  saveCareer: (slug: string, patch: Record<string, unknown>) => api<CareerAdminDetail>(`/admin/careers/${slug}`, { method: 'PATCH', body: patch }),
  setCareerStatus: (slug: string, status: 'published' | 'draft') => api<CareerAdminDetail>(`/admin/careers/${slug}/status`, { method: 'PUT', body: { status } }),
  saveRoadmap: (slug: string, roadmap: Pick<CareerAdminDetail['roadmap'], 'stages' | 'retiredTopicKeys'>) =>
    api<CareerAdminDetail>(`/admin/careers/${slug}/roadmap`, { method: 'PUT', body: roadmap }),
  revertCareer: (slug: string) => api<CareerAdminDetail>(`/admin/careers/${slug}/revert`, { method: 'POST' }),

  resources: (params: { q?: string; status?: string; page: number }, signal?: AbortSignal) => api<Paged<AdminResource>>(`/admin/resources${qs({ ...params, pageSize: 25 })}`, { signal }),
  resource: (slug: string, signal?: AbortSignal) => api<{ resource: AdminResource }>(`/admin/resources/${slug}`, { signal }),
  createResource: (body: Record<string, unknown>) => api<{ resource: AdminResource }>('/admin/resources', { method: 'POST', body }),
  updateResource: (slug: string, body: Record<string, unknown>) => api<{ resource: AdminResource }>(`/admin/resources/${slug}`, { method: 'PATCH', body }),
  verifyResource: (slug: string) => api<{ slug: string; verification: AdminResource['verification'] }>(`/admin/resources/${slug}/verify`, { method: 'POST' }),

  courses: (params: { q?: string; status?: string; page: number }, signal?: AbortSignal) => api<Paged<AdminCourse>>(`/admin/courses${qs({ ...params, pageSize: 25 })}`, { signal }),
  course: (slug: string, signal?: AbortSignal) => api<{ course: AdminCourse }>(`/admin/courses/${slug}`, { signal }),
  createCourse: (body: Record<string, unknown>) => api<{ course: AdminCourse }>('/admin/courses', { method: 'POST', body }),
  updateCourse: (slug: string, body: Record<string, unknown>) => api<{ course: AdminCourse }>(`/admin/courses/${slug}`, { method: 'PATCH', body }),

  quizzes: (params: { q?: string; status?: string; page: number }, signal?: AbortSignal) => api<Paged<QuizListItem>>(`/admin/quizzes${qs({ ...params, pageSize: 25 })}`, { signal }),
  quiz: (slug: string, signal?: AbortSignal) => api<{ quiz: AdminQuiz }>(`/admin/quizzes/${slug}`, { signal }),
  createQuiz: (body: Record<string, unknown>) => api<{ quiz: AdminQuiz }>('/admin/quizzes', { method: 'POST', body }),
  updateQuiz: (slug: string, body: Record<string, unknown>) => api<{ quiz: AdminQuiz }>(`/admin/quizzes/${slug}`, { method: 'PATCH', body }),

  projects: (signal?: AbortSignal) => api<{ items: ProjectListItem[] }>('/admin/projects', { signal }),
  project: (slug: string, signal?: AbortSignal) => api<{ project: AdminProject }>(`/admin/projects/${slug}`, { signal }),
  createProject: (body: Record<string, unknown>) => api<{ project: AdminProject }>('/admin/projects', { method: 'POST', body }),
  updateProject: (slug: string, body: Record<string, unknown>) => api<{ project: AdminProject; removedTasks: string[] }>(`/admin/projects/${slug}`, { method: 'PATCH', body }),

  /** Publish, unpublish or archive any learning content item. */
  setStatus: (kind: ContentKind, slug: string, status: PublicationStatus) => api<unknown>(`/admin/${kind}/${slug}/status`, { method: 'PUT', body: { status } }),
  /** Deletes, or archives when learners or the authored content still depend on the item. */
  remove: (kind: ContentKind, slug: string) => api<{ deleted: boolean; archived: boolean }>(`/admin/${kind}/${slug}`, { method: 'DELETE' }),
}

export type ContentKind = 'resources' | 'courses' | 'quizzes' | 'projects'
