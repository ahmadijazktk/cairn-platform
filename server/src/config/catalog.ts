/**
 * Values a profile may hold. These mirror the public catalogue in the client
 * (client/src/data/careerPaths.ts and client/src/features/auth/profileOptions.ts);
 * keep them in step when a path or option is added.
 */

export const careerPathSlugs = [
  'frontend-development',
  'backend-development',
  'full-stack-development',
  'mobile-app-development',
  'ui-ux-design',
  'ai-machine-learning',
  'data-science',
  'data-engineering',
  'cybersecurity',
  'cloud-computing',
  'devops',
  'qa-software-testing',
  'game-development',
] as const

/** Broad areas of interest; the same six fields that group the career paths. */
export const interestAreas = ['software', 'design', 'data-ai', 'infrastructure', 'security', 'quality'] as const

export const experienceLevels = ['new', 'beginner', 'intermediate', 'experienced'] as const

export type CareerPathSlug = (typeof careerPathSlugs)[number]
export type InterestArea = (typeof interestAreas)[number]
export type ExperienceLevel = (typeof experienceLevels)[number]
