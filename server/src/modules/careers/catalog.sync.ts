import { createHash } from 'node:crypto'
import { careerContent } from '../../content/index.js'
import type { CareerContent } from '../../content/types.js'
import { validateContent } from '../../content/validateContent.js'
import { CareerPathModel } from './careerPath.model.js'
import { CareerProgressModel } from './careerProgress.model.js'
import { RoadmapModel } from './roadmap.model.js'

export interface SyncReport {
  created: string[]
  updated: string[]
  unchanged: string[]
  /** Careers edited in the admin dashboard, which the sync does not overwrite. */
  adminOwned: string[]
  /** Careers whose roadmap change was refused because it would drop learners' progress. */
  blocked: Array<{ slug: string; reason: string }>
}

export function logSyncReport(report: SyncReport) {
  const changed = [...report.created, ...report.updated]
  if (changed.length) console.info(`Career content synced: ${changed.join(', ')}`)
  for (const blocked of report.blocked) {
    console.error(`Career content for ${blocked.slug} was NOT updated. ${blocked.reason}`)
  }
}

const hashOf =(career: CareerContent) => createHash('sha256').update(JSON.stringify(career)).digest('hex')

/**
 * Writes the authored career and roadmap content (src/content) to MongoDB.
 *
 * Safe to run on every start: a career is only written when its content hash
 * changed, and careers edited in the admin dashboard are skipped. A roadmap update that removes topic keys learners have completed is
 * refused unless the keys are listed in `retiredTopicKeys` or kept as a topic's
 * `formerKeys`, so progress is never silently lost.
 */
export async function syncCatalog(careers: CareerContent[] = careerContent): Promise<SyncReport> {
  const problems = validateContent(careers)
  if (problems.length) {
    throw new Error(`Career content is invalid:\n- ${problems.join('\n- ')}`)
  }

  const report: SyncReport = { created: [], updated: [], unchanged: [], adminOwned: [], blocked: [] }

  for (const [order, career] of careers.entries()) {
    const { roadmap, ...profile } = career
    const contentHash = hashOf(career)

    const existing = await CareerPathModel.findOne({ slug: career.slug }).lean()
    if (existing?.managedBy === 'admin') {
      report.adminOwned.push(career.slug)
      continue
    }
    const existingRoadmap = existing ? await RoadmapModel.findOne({ careerPath: existing._id }).lean() : null

    if (existingRoadmap?.contentHash === contentHash && existing?.order === order) {
      report.unchanged.push(career.slug)
      continue
    }

    if (existingRoadmap) {
      const nextKeys = new Set(
        roadmap.stages.flatMap((stage) => stage.topics.flatMap((topic) => [topic.key, ...(topic.formerKeys ?? [])])),
      )
      const retired = new Set(roadmap.retiredTopicKeys ?? [])
      const removed = existingRoadmap.stages
        .flatMap((stage) => stage.topics.map((topic) => topic.key))
        .filter((key) => !nextKeys.has(key) && !retired.has(key))

      if (removed.length) {
        const affected = await CareerProgressModel.countDocuments({
          careerSlug: career.slug,
          'completedTopics.topicKey': { $in: removed },
        })
        if (affected > 0) {
          report.blocked.push({
            slug: career.slug,
            reason:
              `${affected} learner(s) completed topics that the new content removes (${removed.join(', ')}). ` +
              'Add them to a topic’s formerKeys if renamed, or to retiredTopicKeys if intentionally removed.',
          })
          continue
        }
      }
    }

    const saved = await CareerPathModel.findOneAndUpdate(
      { slug: career.slug },
      { $set: { ...profile, order } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    )
    await RoadmapModel.findOneAndUpdate(
      { careerPath: saved._id },
      {
        $set: {
          version: roadmap.version,
          contentHash,
          stages: roadmap.stages,
          retiredTopicKeys: roadmap.retiredTopicKeys ?? [],
        },
      },
      { upsert: true, runValidators: true },
    )
    ;(existing ? report.updated : report.created).push(career.slug)
  }

  return report
}
