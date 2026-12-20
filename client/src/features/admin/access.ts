import type { Permission, User } from '@/features/auth/types'

export const can = (user: Pick<User, 'permissions'>, permission: Permission) => user.permissions?.includes(permission) ?? false

export const roleLabels = { learner: 'Learner', moderator: 'Moderator', admin: 'Admin' } as const

export const adminRoutes = {
  overview: '/admin',
  users: '/admin/users',
  moderation: '/admin/moderation',
  content: '/admin/content',
  contentTab: (tab: string) => `/admin/content?tab=${tab}`,
  career: (slug: string) => `/admin/content/careers/${slug}`,
  resource: (slug: string) => `/admin/content/resources/${slug}`,
  course: (slug: string) => `/admin/content/courses/${slug}`,
  quiz: (slug: string) => `/admin/content/quizzes/${slug}`,
  project: (slug: string) => `/admin/content/projects/${slug}`,
  ai: '/admin/ai',
  settings: '/admin/settings',
  audit: '/admin/audit',
} as const

/** The first staff page a role can open, for the "Staff" entry point. */
export function staffHome(user: Pick<User, 'permissions'>) {
  if (can(user, 'stats.view')) return adminRoutes.overview
  if (can(user, 'moderation.manage')) return adminRoutes.moderation
  return null
}
