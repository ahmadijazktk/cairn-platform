import type { CareerPathSlug } from '../../config/catalog.js'
import type { CourseContent, ResourceCategory, ResourceContent, TopicRef } from './types.js'

const careers = {
  fe: 'frontend-development',
  be: 'backend-development',
  fs: 'full-stack-development',
  mob: 'mobile-app-development',
  ux: 'ui-ux-design',
  ai: 'ai-machine-learning',
  ds: 'data-science',
  de: 'data-engineering',
  sec: 'cybersecurity',
  cloud: 'cloud-computing',
  ops: 'devops',
  qa: 'qa-software-testing',
  game: 'game-development',
} as const satisfies Record<string, CareerPathSlug>

export type CareerAlias = keyof typeof careers

/** Topic references for one career: `on('fe', 'flexbox', 'css-grid')`. */
export const on = (career: CareerAlias, ...topicKeys: string[]): TopicRef[] =>
  topicKeys.map((key) => `${careers[career]}/${key}` as TopicRef)

export const career = (alias: CareerAlias): CareerPathSlug => careers[alias]

/** Resources in one file share a category; each entry can still override it. */
export const inCategory = (
  category: ResourceCategory,
  entries: Array<Omit<ResourceContent, 'category' | 'topics'> & { topics: TopicRef[][]; category?: ResourceCategory }>,
): ResourceContent[] =>
  entries.map(({ topics, ...entry }) => ({ category, ...entry, topics: topics.flat() }))

export const defineCourse = (course: CourseContent) => course
