import { permissionsOf } from './roles.js'
import type { UserDocument } from './user.model.js'

/** The only shape in which a user leaves the API. Never includes the password hash. */
export function serializeUser(user: UserDocument) {
  const profile = user.profile
  return {
    id: user.id as string,
    email: user.email,
    role: user.role,
    /** What the role allows, so the client can show staff navigation. The server checks every request itself. */
    permissions: permissionsOf(user.role),
    createdAt: user.createdAt,
    /** The learner's time zone for streaks and reminders; null until set. */
    timezone: user.settings?.timezone ?? null,
    profile: {
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl ?? null,
      bio: profile.bio ?? '',
      experienceLevel: profile.experienceLevel ?? null,
      interests: [...(profile.interests ?? [])],
      careerGoals: profile.careerGoals ?? '',
      careerPath: profile.careerPath ?? null,
      skills: [...(profile.skills ?? [])],
      githubUrl: profile.githubUrl ?? null,
      linkedinUrl: profile.linkedinUrl ?? null,
    },
  }
}

export type PublicUser = ReturnType<typeof serializeUser>
