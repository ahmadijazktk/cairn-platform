import { createHash } from 'node:crypto'
import { careerContent } from '../../content/index.js'
import { courseContent, resourceContent } from '../../content/learning/index.js'
import type { ResourceContent, TopicRef } from '../../content/learning/types.js'
import { validateLearning } from '../../content/learning/validateLearning.js'
import { ResourceModel } from './resource.model.js'
import { derivedResourceFields } from './resources.service.js'

export interface ResourceSyncReport {
  created: number
  updated: number
  unchanged: number
  /** Seeded resources an admin has since edited: the seed leaves them alone. */
  adminOwned: number
  /** Seeded resources no longer in the content, now archived (bookmarks are kept). */
  archived: number
}

export const toTopicRef = (ref: TopicRef) => {
  const [career, topicKey] = ref.split('/') as [string, string]
  return { career, topicKey }
}

const hashOf = (resource: ResourceContent, order: number) =>
  createHash('sha256').update(JSON.stringify({ resource, order })).digest('hex')

/**
 * Writes the curated resources in src/content/learning to MongoDB. Safe to
 * run on every start: unchanged resources are skipped, admin-edited ones are
 * never overwritten, and verification results are always kept.
 */
export async function syncResources(resources = resourceContent): Promise<ResourceSyncReport> {
  const problems = validateLearning(careerContent, resources, courseContent)
  if (problems.length) throw new Error(`Learning content is invalid:\n- ${problems.join('\n- ')}`)

  const report: ResourceSyncReport = { created: 0, updated: 0, unchanged: 0, adminOwned: 0, archived: 0 }
  const existing = new Map(
    (await ResourceModel.find({}, { slug: 1, url: 1, managedBy: 1, contentHash: 1 }).lean()).map((r) => [r.slug, r]),
  )

  for (const [order, resource] of resources.entries()) {
    const current = existing.get(resource.slug)
    const contentHash = hashOf(resource, order)
    if (current?.managedBy === 'admin') {
      report.adminOwned++
      continue
    }
    if (current?.contentHash === contentHash) {
      report.unchanged++
      continue
    }
    const topics = resource.topics.map(toTopicRef)
    const fields = {
      title: resource.title,
      description: resource.description,
      url: resource.url,
      provider: resource.provider,
      type: resource.type,
      category: resource.category,
      difficulty: resource.difficulty,
      pricing: resource.pricing,
      language: resource.language ?? 'en',
      duration: resource.duration ?? null,
      technologies: resource.technologies,
      topics,
      order,
      contentHash,
      ...derivedResourceFields({ ...resource, topics }),
    }
    await ResourceModel.updateOne(
      { slug: resource.slug },
      current
        ? {
            $set: {
              ...fields,
              status: 'published',
              // A changed URL makes any earlier check meaningless.
              ...(current.url !== resource.url ? { verification: uncheckedVerification() } : {}),
            },
          }
        : { $set: fields, $setOnInsert: { slug: resource.slug, managedBy: 'seed', status: 'published' } },
      { upsert: true, runValidators: true },
    )
    if (current) report.updated++
    else report.created++
  }

  const slugs = new Set(resources.map((r) => r.slug))
  const removed = [...existing.values()].filter((r) => r.managedBy === 'seed' && !slugs.has(r.slug)).map((r) => r.slug)
  if (removed.length) {
    const result = await ResourceModel.updateMany({ slug: { $in: removed }, status: { $ne: 'archived' } }, { $set: { status: 'archived' } })
    report.archived = result.modifiedCount
  }
  return report
}

export const uncheckedVerification = () => ({
  status: 'unchecked' as const,
  httpStatus: null,
  finalUrl: null,
  note: null,
  checkedAt: null,
})

export function logResourceSync(report: ResourceSyncReport) {
  if (report.created || report.updated || report.archived)
    console.info(
      `Learning resources synced: ${report.created} created, ${report.updated} updated, ${report.archived} archived` +
        (report.adminOwned ? `, ${report.adminOwned} admin-edited left unchanged` : ''),
    )
}
