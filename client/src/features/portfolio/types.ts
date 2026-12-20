/** Shapes returned by the API (server/src/modules/portfolio). */
import type { ProjectImage, ProjectLevel } from '@/features/projects/types'

export type Visibility = 'private' | 'public'

export interface PortfolioSettings {
  handle: string | null
  visibility: Visibility
  headline: string
  showLinks: boolean
}

export interface PortfolioEntry {
  id: string
  /** "cairn": a CAIRN project, whose details come from its submission. "external": added by hand. */
  kind: 'cairn' | 'external'
  visibility: Visibility
  featured: boolean
  order: number
  title: string
  description: string
  repoUrl: string | null
  liveUrl: string | null
  technologies: string[]
  images: ProjectImage[]
  learned: string
  challenges: string
  project: { slug: string; title: string; career: string; difficulty: ProjectLevel } | null
  submissionId: string | null
}

export interface MyPortfolio {
  settings: PortfolioSettings
  entries: PortfolioEntry[]
  availableSubmissions: Array<{ id: string; projectSlug: string; title: string; updatedAt: string }>
}

export interface ExternalEntryInput {
  title: string
  description: string
  repoUrl: string
  liveUrl: string
  technologies: string[]
  images: string[]
}

export type PublicEntry = Omit<PortfolioEntry, 'visibility' | 'order' | 'submissionId'>

export interface PublicPortfolio {
  handle: string
  name: string
  avatarUrl: string | null
  headline: string
  bio: string
  careerPath: { slug: string; title: string } | null
  skills: string[]
  links: { github: string | null; linkedin: string | null }
  projects: PublicEntry[]
}
