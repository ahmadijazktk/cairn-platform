import type { PipelineStage, Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import type { Difficulty, ResourceType } from '../../content/learning/types.js'
import { AppError } from '../../lib/errors.js'
import { BookmarkModel } from './bookmark.model.js'
import { type ResourceRecord, ResourceModel } from './resource.model.js'

export const resourceNotFound = () => new AppError(404, 'RESOURCE_NOT_FOUND', 'That resource does not exist.')

/** Fields every learner-facing resource view needs. */
export function serializeResource(r: ResourceRecord) {
  const checked = r.verification?.checkedAt
  return {
    slug: r.slug,
    title: r.title,
    description: r.description,
    url: r.url,
    imageUrl: r.imageUrl ?? null,
    provider: r.provider,
    type: r.type,
    category: r.category,
    difficulty: r.difficulty,
    pricing: r.pricing,
    language: r.language,
    duration: r.duration ?? null,
    technologies: r.technologies,
    careers: r.careers,
    // Only ever reports a check that actually happened, with its date.
    linkCheck: checked ? { status: r.verification.status, checkedAt: checked.toISOString() } : null,
  }
}
export type ResourceSummary = ReturnType<typeof serializeResource>

/** Derived fields kept on the document so filtering and search stay index-friendly. */
export function derivedResourceFields(input: {
  title: string
  provider: string
  description: string
  technologies: string[]
  careers?: string[]
  topics: Array<{ career: string; topicKey: string }>
}) {
  return {
    careers: [...new Set([...(input.careers ?? []), ...input.topics.map((t) => t.career)])],
    searchText: [input.title, input.provider, input.description, ...input.technologies].join(' ').toLowerCase(),
  }
}

export interface ResourceFilters {
  q?: string
  path?: string
  tech?: string
  level?: Difficulty
  type?: ResourceType
  lang?: string
  price?: string
}
export type ResourceSort = 'recommended' | 'title' | 'newest'

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A beginner filter also includes resources meant for all levels, and so on. */
const levelMatch = (level: Difficulty) => (level === 'all-levels' ? 'all-levels' : { $in: [level, 'all-levels'] })

type FacetKey = Exclude<keyof ResourceFilters, 'q'>

function filterStage(filters: ResourceFilters, skip?: FacetKey) {
  const match: Record<string, unknown> = {}
  if (filters.path && skip !== 'path') match.careers = filters.path
  if (filters.tech && skip !== 'tech') match.technologies = filters.tech
  if (filters.level && skip !== 'level') match.difficulty = levelMatch(filters.level)
  if (filters.type && skip !== 'type') match.type = filters.type
  if (filters.lang && skip !== 'lang') match.language = filters.lang
  if (filters.price && skip !== 'price') match.pricing = filters.price
  return match
}

const sortStage: Record<ResourceSort, Record<string, 1 | -1>> = {
  recommended: { order: 1, _id: 1 },
  title: { title: 1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
}

const countBy = (field: string, skip: FacetKey, filters: ResourceFilters, unwind = false): PipelineStage.FacetPipelineStage[] => [
  { $match: filterStage(filters, skip) },
  ...(unwind ? [{ $unwind: `$${field}` }] : []),
  { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  { $sort: { count: -1, _id: 1 } },
]

const toCounts = (rows: Array<{ _id: string; count: number }>) =>
  Object.fromEntries(rows.map((row) => [row._id, row.count])) as Record<string, number>

/**
 * Published resources matching the search and filters, one page at a time,
 * with counts for each filter option. A facet's counts ignore that facet's
 * own selection, so every option shows what choosing it would return.
 */
export async function listResources(filters: ResourceFilters, sort: ResourceSort, page: number, pageSize: number) {
  const base: Record<string, unknown> = { status: 'published' }
  const terms = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  if (terms.length) base.$and = terms.map((term) => ({ searchText: { $regex: escapeRegex(term) } }))

  const [result] = await ResourceModel.aggregate<{
    items: ResourceRecord[]
    total: Array<{ count: number }>
    type: Array<{ _id: string; count: number }>
    level: Array<{ _id: string; count: number }>
    price: Array<{ _id: string; count: number }>
    lang: Array<{ _id: string; count: number }>
    path: Array<{ _id: string; count: number }>
    tech: Array<{ _id: string; count: number }>
  }>([
    { $match: base },
    {
      $facet: {
        items: [
          { $match: filterStage(filters) },
          { $sort: sortStage[sort] },
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize },
        ],
        total: [{ $match: filterStage(filters) }, { $count: 'count' }],
        type: countBy('type', 'type', filters),
        level: countBy('difficulty', 'level', filters),
        price: countBy('pricing', 'price', filters),
        lang: countBy('language', 'lang', filters),
        path: countBy('careers', 'path', filters, true),
        tech: [...countBy('technologies', 'tech', filters, true), { $limit: 60 }],
      },
    },
  ])

  const levelCounts = toCounts(result.level)
  const allLevels = levelCounts['all-levels'] ?? 0
  const total = result.total[0]?.count ?? 0
  return {
    items: result.items.map(serializeResource),
    page,
    pageSize,
    total,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    facets: {
      type: toCounts(result.type),
      // Mirrors the filter: beginner, intermediate and advanced include all-levels resources.
      level: {
        beginner: (levelCounts.beginner ?? 0) + allLevels,
        intermediate: (levelCounts.intermediate ?? 0) + allLevels,
        advanced: (levelCounts.advanced ?? 0) + allLevels,
        'all-levels': allLevels,
      },
      price: toCounts(result.price),
      lang: toCounts(result.lang),
      path: toCounts(result.path),
      tech: result.tech.map((row) => ({ value: row._id, count: row.count })),
    },
  }
}

export async function getResource(slug: string) {
  const resource = await ResourceModel.findOne({ slug, status: 'published' }).lean<ResourceRecord>()
  if (!resource) throw resourceNotFound()
  return resource
}

/** Types in the order a learner usually wants them under a topic. */
const typePriority: ResourceType[] = ['documentation', 'course', 'guide', 'interactive', 'article', 'video', 'book', 'practice']
const byTopicPriority = (a: ResourceRecord, b: ResourceRecord) =>
  typePriority.indexOf(a.type) - typePriority.indexOf(b.type) || a.order - b.order

/** Recommended resources for one roadmap topic. */
export async function resourcesForTopic(career: CareerPathSlug, topicKey: string, limit = 8) {
  const docs = await ResourceModel.find({ status: 'published', topics: { $elemMatch: { career, topicKey } } })
    .lean<ResourceRecord[]>()
  return docs.sort(byTopicPriority).slice(0, limit).map(serializeResource)
}

/** Every topic's recommended resources for a roadmap, in one request. */
export async function resourcesForRoadmap(career: CareerPathSlug, perTopic = 6) {
  const docs = await ResourceModel.find({ status: 'published', 'topics.career': career }).lean<ResourceRecord[]>()
  const byTopic: Record<string, ResourceRecord[]> = {}
  for (const doc of docs)
    for (const ref of doc.topics) if (ref.career === career) (byTopic[ref.topicKey] ??= []).push(doc)
  return Object.fromEntries(
    Object.entries(byTopic).map(([key, list]) => [key, list.sort(byTopicPriority).slice(0, perTopic).map(serializeResource)]),
  )
}

/* Bookmarks: every query is scoped to the signed-in user's id. */

export async function bookmarkResource(userId: Types.ObjectId, slug: string) {
  const resource = await getResource(slug)
  await BookmarkModel.updateOne(
    { user: userId, resource: resource._id },
    { $setOnInsert: { user: userId, resource: resource._id } },
    { upsert: true },
  )
}

export async function removeBookmark(userId: Types.ObjectId, slug: string) {
  const resource = await ResourceModel.findOne({ slug }, { _id: 1 }).lean()
  if (resource) await BookmarkModel.deleteOne({ user: userId, resource: resource._id })
}

/** Saved resources, newest first. Unpublished resources are hidden but the bookmark is kept. */
export async function listBookmarks(userId: Types.ObjectId) {
  const bookmarks = await BookmarkModel.find({ user: userId }).sort({ createdAt: -1 }).limit(500).lean()
  const resources = await ResourceModel.find({
    _id: { $in: bookmarks.map((b) => b.resource) },
    status: 'published',
  }).lean<ResourceRecord[]>()
  const byId = new Map(resources.map((r) => [String(r._id), r]))
  return bookmarks.flatMap((b) => {
    const resource = byId.get(String(b.resource))
    return resource ? [{ savedAt: (b.createdAt as Date).toISOString(), resource: serializeResource(resource) }] : []
  })
}

/** Just the saved slugs, so lists can show which resources are saved. */
export async function bookmarkedSlugs(userId: Types.ObjectId) {
  const bookmarks = await BookmarkModel.find({ user: userId }, { resource: 1 }).lean()
  const resources = await ResourceModel.find({ _id: { $in: bookmarks.map((b) => b.resource) } }, { slug: 1 }).lean()
  return resources.map((r) => r.slug)
}

export async function bookmarkSummary(userId: Types.ObjectId) {
  const saved = await listBookmarks(userId)
  return { count: saved.length, recent: saved.slice(0, 3) }
}
