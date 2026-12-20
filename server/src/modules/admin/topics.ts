import { courseContent } from '../../content/learning/courses.js'
import { resourceContent } from '../../content/learning/index.js'
import { projectContent } from '../../content/projects/index.js'
import { quizContent } from '../../content/quizzes/index.js'
import { validationError } from '../../lib/errors.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { RoadmapModel } from '../careers/roadmap.model.js'

export interface TopicInfo {
  title: string
  stageKey: string
  stageTitle: string
}

/**
 * Every roadmap topic and stage as stored, keyed "career/key". Admin edits
 * can change roadmaps, so content links are checked against the database
 * rather than the authored files.
 */
export async function roadmapIndex() {
  const [careers, roadmaps] = await Promise.all([
    CareerPathModel.find({}, { slug: 1 }).lean(),
    RoadmapModel.find({}, { careerPath: 1, 'stages.key': 1, 'stages.title': 1, 'stages.topics.key': 1, 'stages.topics.title': 1 }).lean(),
  ])
  const slugOf = new Map(careers.map((c) => [String(c._id), c.slug]))
  const topics = new Map<string, TopicInfo>()
  const stages = new Map<string, string>()
  for (const r of roadmaps) {
    const career = slugOf.get(String(r.careerPath))
    if (!career) continue
    for (const s of r.stages) {
      stages.set(`${career}/${s.key}`, s.title)
      for (const t of s.topics) topics.set(`${career}/${t.key}`, { title: t.title, stageKey: s.key, stageTitle: s.title })
    }
  }
  return { topics, stages }
}

export async function assertTopicsExist(refs: Array<{ career: string; topicKey: string }>, field = 'topics') {
  if (!refs.length) return
  const { topics } = await roadmapIndex()
  const unknown = refs.filter((t) => !topics.has(`${t.career}/${t.topicKey}`))
  if (unknown.length) throw validationError({ [field]: `Unknown roadmap topic: ${unknown.map((t) => `${t.career}/${t.topicKey}`).join(', ')}` })
}

/**
 * True when the item still exists in src/content. Deleting such an item
 * would only bring it back on the next seed, so it is archived instead.
 */
export function isAuthored(kind: 'resource' | 'course' | 'quiz' | 'project', slug: string) {
  const lists = { resource: resourceContent, course: courseContent, quiz: quizContent, project: projectContent }
  return (lists[kind] as Array<{ slug: string }>).some((item) => item.slug === slug)
}
