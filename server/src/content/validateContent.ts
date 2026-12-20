import { careerPathSlugs } from '../config/catalog.js'
import type { CareerContent } from './types.js'

const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** The pace the duration estimates assume: 10–15 hours a week, about 4.33 weeks a month. */
export const HOURS_PER_MONTH_AT_GUIDE_PACE = 12.5 * 4.33

/**
 * Checks authored content for mistakes that would confuse learners or break
 * progress tracking. Returns readable problems; an empty list means valid.
 */
export function validateContent(careers: CareerContent[]): string[] {
  const problems: string[] = []
  const slugs = careers.map((career) => career.slug)

  const missing = careerPathSlugs.filter((slug) => !slugs.includes(slug))
  if (missing.length) problems.push(`Missing career content for: ${missing.join(', ')}`)
  if (new Set(slugs).size !== slugs.length) problems.push('Career slugs must be unique.')

  for (const career of careers) problems.push(...validateCareer(career, slugs))

  return problems
}

/**
 * Checks one career and its roadmap. Used for authored content and for admin
 * edits. `durationCheck` compares required hours with the stated duration;
 * admins get that as a warning rather than an error.
 */
export function validateCareer(career: CareerContent, allSlugs: readonly string[], options = { durationCheck: true }): string[] {
  const problems: string[] = []
  const at = (message: string) => problems.push(`${career.slug}: ${message}`)

  for (const related of career.related) {
    if (related === career.slug) at('a career cannot be related to itself')
    if (!allSlugs.includes(related)) at(`related path "${related}" does not exist`)
  }
  if (career.duration.minMonths > career.duration.maxMonths) at('duration minimum exceeds maximum')

  const { stages, retiredTopicKeys = [] } = career.roadmap
  if (stages.length < 3) at('a roadmap needs at least three stages')

  const stageKeys = new Set<string>()
  const seenTopics = new Set<string>()
  const allTopicKeys = new Set(stages.flatMap((stage) => stage.topics.map((topic) => topic.key)))
  let requiredHours = 0

  for (const stage of stages) {
    if (!KEY_PATTERN.test(stage.key)) at(`stage key "${stage.key}" must be kebab-case`)
    if (stageKeys.has(stage.key)) at(`duplicate stage key "${stage.key}"`)
    stageKeys.add(stage.key)
    if (!stage.topics.some((topic) => !topic.optional)) at(`stage "${stage.key}" has no required topics`)
    if (!stage.objectives.length || !stage.outcomes.length || !stage.exercises.length) {
      at(`stage "${stage.key}" needs objectives, exercises and outcomes`)
    }

    for (const topic of stage.topics) {
      const where = `topic "${topic.key}"`
      if (!KEY_PATTERN.test(topic.key)) at(`${where} key must be kebab-case`)
      if (seenTopics.has(topic.key)) at(`duplicate ${where}`)
      if (!(topic.hours > 0 && topic.hours <= 120)) at(`${where} needs realistic hours (1–120)`)
      if (!topic.concepts.length) at(`${where} needs key concepts`)
      for (const prerequisite of topic.prerequisites ?? []) {
        if (!allTopicKeys.has(prerequisite)) at(`${where} has unknown prerequisite "${prerequisite}"`)
        else if (!seenTopics.has(prerequisite)) at(`${where} lists "${prerequisite}", which comes later in the roadmap`)
      }
      for (const former of topic.formerKeys ?? []) {
        if (allTopicKeys.has(former)) at(`${where} former key "${former}" is still in use`)
      }
      seenTopics.add(topic.key)
      if (!topic.optional) requiredHours += topic.hours
    }
  }

  for (const retired of retiredTopicKeys) {
    if (allTopicKeys.has(retired)) at(`retired key "${retired}" is still in use`)
  }

  // The roadmap should be consistent with the path's stated time to job-ready.
  if (!options.durationCheck) return problems
  const months = requiredHours / HOURS_PER_MONTH_AT_GUIDE_PACE
  if (months < career.duration.minMonths * 0.55 || months > career.duration.maxMonths) {
    at(
      `required topics total ${requiredHours} hours (≈${months.toFixed(1)} months at 12.5 h/week), ` +
        `which does not fit the stated ${career.duration.label}`,
    )
  }
  return problems
}
