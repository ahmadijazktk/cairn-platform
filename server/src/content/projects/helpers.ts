import type { CareerPathSlug } from '../../config/catalog.js'
import { career, type CareerAlias } from '../learning/helpers.js'
import type { TopicRef } from '../learning/types.js'
import type { MilestoneContent, ProjectContent, StageRef } from './types.js'

/** `topics('fe', 'flexbox', 'css-grid')` */
export const topics = (alias: CareerAlias, ...keys: string[]) => keys.map((key) => `${career(alias)}/${key}` as TopicRef)
/** `stages('fe', 'web-foundations')` */
export const stages = (alias: CareerAlias, ...keys: string[]) => keys.map((key) => `${career(alias)}/${key}` as StageRef)

/** A milestone: tasks are written as [key, title] or [key, title, detail]. */
export const milestone = (
  key: string,
  title: string,
  summary: string,
  guidance: string[],
  tasks: Array<[string, string] | [string, string, string]>,
): MilestoneContent => ({
  key,
  title,
  summary,
  guidance,
  tasks: tasks.map(([taskKey, taskTitle, detail]) => ({ key: taskKey, title: taskTitle, ...(detail ? { detail } : {}) })),
})

export function defineProject(project: Omit<ProjectContent, 'career'> & { career: CareerAlias }): ProjectContent {
  return { ...project, career: career(project.career) as CareerPathSlug }
}
