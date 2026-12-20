/**
 * Presentation helpers for career paths. The career content itself (titles,
 * details, roadmaps) comes from the API; this file only maps stable ids to
 * labels and icons. The server accepts the same field ids
 * (server/src/config/catalog.ts).
 */
import {
  Brain,
  ChartLine,
  Cloud,
  Database,
  Gamepad2,
  Layers,
  type LucideIcon,
  Monitor,
  PenTool,
  Route,
  Rocket,
  Server,
  ShieldCheck,
  Smartphone,
  TestTube,
} from 'lucide-react'

export type FieldId = 'software' | 'design' | 'data-ai' | 'infrastructure' | 'security' | 'quality'

export interface Field {
  id: FieldId
  name: string
  description: string
}

export const fields: Field[] = [
  { id: 'software', name: 'Software engineering', description: 'Build the products people use every day.' },
  { id: 'design', name: 'Design', description: 'Shape how products look, feel and work.' },
  { id: 'data-ai', name: 'Data and AI', description: 'Turn data into insight and intelligent systems.' },
  { id: 'infrastructure', name: 'Cloud and infrastructure', description: 'Keep software running, scaling and shipping.' },
  { id: 'security', name: 'Security', description: 'Protect systems, data and the people behind them.' },
  { id: 'quality', name: 'Quality', description: 'Make sure software works the way it should.' },
]

export const getField = (id: FieldId) => fields.find((field) => field.id === id) as Field

export type Difficulty = 1 | 2 | 3

export const difficultyLabels: Record<Difficulty, string> = {
  1: 'Beginner-friendly',
  2: 'Moderate',
  3: 'Challenging',
}

const icons: Record<string, LucideIcon> = {
  'frontend-development': Monitor,
  'backend-development': Server,
  'full-stack-development': Layers,
  'mobile-app-development': Smartphone,
  'ui-ux-design': PenTool,
  'ai-machine-learning': Brain,
  'data-science': ChartLine,
  'data-engineering': Database,
  cybersecurity: ShieldCheck,
  'cloud-computing': Cloud,
  devops: Rocket,
  'qa-software-testing': TestTube,
  'game-development': Gamepad2,
}

/** Stable career ids, matching server/src/config/catalog.ts. */
export const careerSlugs = Object.keys(icons)
export const isCareerSlug = (value: string | null | undefined): value is string => Boolean(value && value in icons)

export const careerIcon = (slug: string): LucideIcon => icons[slug] ?? Route

/** Icon tile tone per field, so each field reads as a family across pages. */
export const fieldTones: Record<FieldId, 'accent' | 'lavender' | 'ink' | 'neutral'> = {
  software: 'accent',
  design: 'lavender',
  'data-ai': 'ink',
  infrastructure: 'accent',
  security: 'ink',
  quality: 'lavender',
}

export type StageLevel = 'foundation' | 'intermediate' | 'advanced'

export const stageLevelLabels: Record<StageLevel, string> = {
  foundation: 'Foundation',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export type StartingLevel = 'beginner' | 'some-knowledge' | 'intermediate'
export type WeeklyPace = '3-5' | '6-10' | '11-20' | '20-plus'

export const startingLevels: Array<{ value: StartingLevel; label: string; description: string }> = [
  { value: 'beginner', label: 'Complete beginner', description: 'Start at the beginning and work through in order.' },
  {
    value: 'some-knowledge',
    label: 'Some basic knowledge',
    description: 'Skim the foundations and mark what you already know.',
  },
  { value: 'intermediate', label: 'Intermediate', description: 'Hide what you know and focus on the gaps.' },
]

export const weeklyPaces: Array<{ value: WeeklyPace; label: string }> = [
  { value: '3-5', label: '3–5 hours a week' },
  { value: '6-10', label: '6–10 hours a week' },
  { value: '11-20', label: '11–20 hours a week' },
  { value: '20-plus', label: 'More than 20 hours a week' },
]
