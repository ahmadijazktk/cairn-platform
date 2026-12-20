import { type FieldId, fields } from '@/features/careers/taxonomy'

/**
 * Options a profile can hold. The server accepts exactly these values
 * (server/src/config/catalog.ts); keep both lists in step.
 */

export type ExperienceLevel = 'new' | 'beginner' | 'intermediate' | 'experienced'

export const experienceLevels: Array<{ value: ExperienceLevel; label: string; description: string }> = [
  { value: 'new', label: 'New to tech', description: 'Haven’t started learning yet' },
  { value: 'beginner', label: 'Learning the basics', description: 'Following tutorials or a first course' },
  { value: 'intermediate', label: 'Building projects', description: 'Making things on my own' },
  { value: 'experienced', label: 'Working in tech', description: 'Changing or growing my role' },
]

export const experienceLabel = (value: ExperienceLevel | null) =>
  experienceLevels.find((level) => level.value === value)?.label ?? null

/** Areas of interest are the six fields that group the career paths. */
export type InterestArea = FieldId

export const interestAreas: Array<{ value: InterestArea; label: string }> = fields.map((field) => ({
  value: field.id,
  label: field.name,
}))

export const PROFILE_LIMITS = {
  bio: 280,
  careerGoals: 500,
  skills: 20,
  skillLength: 40,
} as const
