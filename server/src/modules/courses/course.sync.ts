import { createHash } from 'node:crypto'
import { courseContent } from '../../content/learning/index.js'
import type { CourseContent } from '../../content/learning/types.js'
import { toTopicRef } from '../resources/resource.sync.js'
import { CourseModel } from './course.model.js'

export interface CourseSyncReport {
  created: number
  updated: number
  unchanged: number
  adminOwned: number
  archived: number
}

const hashOf = (course: CourseContent, order: number) =>
  createHash('sha256').update(JSON.stringify({ course, order })).digest('hex')

/**
 * Writes the authored courses to MongoDB (validated together with resources in
 * syncResources, which must run first). Lesson progress is stored by lesson
 * key, so a removed lesson stops counting but its completion is kept.
 */
export async function syncCourses(courses = courseContent): Promise<CourseSyncReport> {
  const report: CourseSyncReport = { created: 0, updated: 0, unchanged: 0, adminOwned: 0, archived: 0 }
  const existing = new Map(
    (await CourseModel.find({}, { slug: 1, managedBy: 1, contentHash: 1 }).lean()).map((c) => [c.slug, c]),
  )

  for (const [order, course] of courses.entries()) {
    const current = existing.get(course.slug)
    const contentHash = hashOf(course, order)
    if (current?.managedBy === 'admin') {
      report.adminOwned++
      continue
    }
    if (current?.contentHash === contentHash) {
      report.unchanged++
      continue
    }
    const fields = {
      title: course.title,
      description: course.description,
      provider: course.provider,
      arrangedBy: course.arrangedBy,
      url: course.url,
      objectives: course.objectives,
      careers: course.careers,
      technologies: course.technologies,
      difficulty: course.difficulty,
      pricing: course.pricing,
      language: course.language ?? 'en',
      duration: course.duration ?? null,
      modules: course.modules.map((m) => ({
        key: m.key,
        title: m.title,
        summary: m.summary ?? null,
        lessons: m.lessons.map((l) => ({
          key: l.key,
          title: l.title,
          url: l.url,
          summary: l.summary ?? null,
          topics: (l.topics ?? []).map(toTopicRef),
        })),
      })),
      order,
      contentHash,
      status: 'published',
      searchText: [course.title, course.provider, course.description, ...course.technologies].join(' ').toLowerCase(),
    }
    await CourseModel.updateOne(
      { slug: course.slug },
      { $set: fields, $setOnInsert: { slug: course.slug, managedBy: 'seed' } },
      { upsert: true, runValidators: true },
    )
    if (current) report.updated++
    else report.created++
  }

  const slugs = new Set(courses.map((c) => c.slug))
  const removed = [...existing.values()].filter((c) => c.managedBy === 'seed' && !slugs.has(c.slug)).map((c) => c.slug)
  if (removed.length) {
    const result = await CourseModel.updateMany({ slug: { $in: removed }, status: { $ne: 'archived' } }, { $set: { status: 'archived' } })
    report.archived = result.modifiedCount
  }
  return report
}

export function logCourseSync(report: CourseSyncReport) {
  if (report.created || report.updated || report.archived)
    console.info(`Courses synced: ${report.created} created, ${report.updated} updated, ${report.archived} archived`)
}
