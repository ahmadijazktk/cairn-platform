import type { CareerContent } from '../types.js'
import {
  type CourseContent,
  difficulties,
  languages,
  pricings,
  resourceCategories,
  type ResourceContent,
  resourceTypes,
} from './types.js'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function checkUrl(url: string, where: string, problems: string[]) {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') problems.push(`${where}: URL must use https (${url})`)
  } catch {
    problems.push(`${where}: invalid URL (${url})`)
  }
}

/** Topic references as `career/topic` → whether that topic exists. */
export function topicIndex(careers: CareerContent[]) {
  const index = new Set<string>()
  for (const career of careers)
    for (const stage of career.roadmap.stages) for (const topic of stage.topics) index.add(`${career.slug}/${topic.key}`)
  return index
}

/** Every problem with the learning content; empty when it is safe to sync. */
export function validateLearning(
  careers: CareerContent[],
  resources: ResourceContent[],
  courses: CourseContent[],
): string[] {
  const problems: string[] = []
  const topics = topicIndex(careers)
  const careerSlugs = new Set(careers.map((career) => career.slug))

  const slugs = new Set<string>()
  const urls = new Map<string, string>()
  for (const r of resources) {
    const at = `resource ${r.slug}`
    if (!SLUG.test(r.slug)) problems.push(`${at}: slug must be kebab-case`)
    if (slugs.has(r.slug)) problems.push(`${at}: duplicate slug`)
    slugs.add(r.slug)
    const seenAt = urls.get(r.url)
    if (seenAt) problems.push(`${at}: same URL as ${seenAt}`)
    urls.set(r.url, r.slug)
    checkUrl(r.url, at, problems)
    if (!resourceTypes.includes(r.type)) problems.push(`${at}: unknown type ${r.type}`)
    if (!resourceCategories.includes(r.category)) problems.push(`${at}: unknown category ${r.category}`)
    if (!difficulties.includes(r.difficulty)) problems.push(`${at}: unknown difficulty ${r.difficulty}`)
    if (!pricings.includes(r.pricing)) problems.push(`${at}: unknown pricing ${r.pricing}`)
    if (r.language && !languages.includes(r.language)) problems.push(`${at}: unknown language ${r.language}`)
    if (r.title.trim().length < 2 || r.description.trim().length < 20) problems.push(`${at}: title or description too short`)
    if (r.technologies.length === 0) problems.push(`${at}: needs at least one technology`)
    if (r.topics.length === 0) problems.push(`${at}: must link to at least one roadmap topic`)
    const seenTopics = new Set<string>()
    for (const ref of r.topics) {
      if (!topics.has(ref)) problems.push(`${at}: unknown roadmap topic ${ref}`)
      if (seenTopics.has(ref)) problems.push(`${at}: topic ${ref} listed twice`)
      seenTopics.add(ref)
    }
  }

  const courseSlugs = new Set<string>()
  for (const c of courses) {
    const at = `course ${c.slug}`
    if (!SLUG.test(c.slug)) problems.push(`${at}: slug must be kebab-case`)
    if (courseSlugs.has(c.slug)) problems.push(`${at}: duplicate slug`)
    courseSlugs.add(c.slug)
    checkUrl(c.url, at, problems)
    if (c.careers.length === 0) problems.push(`${at}: needs at least one career`)
    for (const slug of c.careers) if (!careerSlugs.has(slug)) problems.push(`${at}: unknown career ${slug}`)
    if (c.objectives.length === 0) problems.push(`${at}: needs learning objectives`)
    if (c.modules.length === 0) problems.push(`${at}: needs at least one module`)
    const moduleKeys = new Set<string>()
    const lessonKeys = new Set<string>()
    for (const m of c.modules) {
      if (!SLUG.test(m.key) || moduleKeys.has(m.key)) problems.push(`${at}: bad or duplicate module key ${m.key}`)
      moduleKeys.add(m.key)
      if (m.lessons.length === 0) problems.push(`${at}/${m.key}: module has no lessons`)
      for (const l of m.lessons) {
        if (!SLUG.test(l.key) || lessonKeys.has(l.key)) problems.push(`${at}: bad or duplicate lesson key ${l.key}`)
        lessonKeys.add(l.key)
        checkUrl(l.url, `${at}/${l.key}`, problems)
        for (const ref of l.topics ?? []) if (!topics.has(ref)) problems.push(`${at}/${l.key}: unknown roadmap topic ${ref}`)
      }
    }
  }
  return problems
}
