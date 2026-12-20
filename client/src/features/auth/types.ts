import type { ExperienceLevel, InterestArea } from './profileOptions'

/** A user as the API returns it (server/src/modules/users/user.serializer.ts). */
export interface User {
  id: string
  email: string
  role: 'learner' | 'admin'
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
