/**
 * Roles and what each may do. Permissions are checked on the server for every
 * request (see requirePermission); the client only uses this list to decide
 * which navigation to show.
 *
 * - learner: every account starts here.
 * - moderator: reviews community reports and can suspend or reactivate
 *   learner accounts. Sees no email addresses, statistics, content or settings.
 * - admin: everything, including roles. Granted only by another admin or by
 *   the make-admin script, never through sign-up or the profile API.
 */
export const roles = ['learner', 'moderator', 'admin'] as const
export type Role = (typeof roles)[number]

export const permissionRoles = {
  'moderation.manage': ['moderator', 'admin'],
  'users.view': ['moderator', 'admin'],
  /** Moderators may only suspend or reactivate learners; checked in the users service. */
  'users.suspend': ['moderator', 'admin'],
  'users.viewEmail': ['admin'],
  'users.changeRole': ['admin'],
  'stats.view': ['admin'],
  'content.manage': ['admin'],
  'ai.view': ['admin'],
  'settings.manage': ['admin'],
  'audit.view': ['admin'],
} as const satisfies Record<string, readonly Role[]>

export type Permission = keyof typeof permissionRoles

export function can(role: string | null | undefined, permission: Permission) {
  return (permissionRoles[permission] as readonly string[]).includes(role ?? '')
}

export function permissionsOf(role: string | null | undefined): Permission[] {
  return (Object.keys(permissionRoles) as Permission[]).filter((p) => can(role, p))
}
