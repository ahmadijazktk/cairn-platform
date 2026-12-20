import type { ExperienceLevel, InterestArea } from './profileOptions'

export type Role = 'learner' | 'moderator' | 'admin'
export type Permission =
  | 'moderation.manage'
  | 'users.view'
  | 'users.suspend'
  | 'users.viewEmail'
  | 'users.changeRole'
  | 'stats.view'
  | 'content.manage'
  | 'ai.view'
  | 'settings.manage'
  | 'audit.view'

/** A user as the API returns it (server/src/modules/users/user.serializer.ts). */
export interface User {
  id: string
  email: string
  role: Role
  /** What the role allows (server/src/modules/users/roles.ts). Used only to choose what to show; the server checks every request. */
  permissions: Permission[]
  createdAt: string
  /** IANA time zone used for streaks and reminders; null until set. */
  timezone: string | null
  profile: Profile
}

export interface Profile {
  fullName: string
  avatarUrl: string | null
  bio: string
  experienceLevel: ExperienceLevel | null
  interests: InterestArea[]
  careerGoals: string
  careerPath: string | null
  skills: string[]
  githubUrl: string | null
  linkedinUrl: string | null
}

export interface UserResponse {
  user: User
}

export interface MessageResponse {
  message: string
}
