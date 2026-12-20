import { AppError } from '../../lib/errors.js'
import type { UserDocument } from '../users/user.model.js'
import type { CareerPathSlug } from '../../config/catalog.js'
import {
  type CareerProgress,
  CareerProgressModel,
  type StartingLevel,
  type WeeklyPace,
} from './careerProgress.model.js'
import { loadRoadmapForProgress } from './careers.service.js'
import type { RoadmapRecord as Roadmap } from './careers.service.js'

/** Hours a week each pace stands for, used only to estimate study time. */
const paceHours: Record<WeeklyPace, [number, number]> = {
  '3-5': [3, 5],
  '6-10': [6, 10],
  '11-20': [11, 20],
  '20-plus': [20, 30],
}

type ProgressDoc = Pick<CareerProgress, 'completedTopics' | 'startingLevel' | 'weeklyPace' | 'lastTopicKey' | 'lastActivityAt'>

const topicNotFound = () => new AppError(404, 'TOPIC_NOT_FOUND', 'That topic is not part of this roadmap.')

/**
 * Calculates a learner's progress from the roadmap as it is now. Completions
 * are matched by topic key (or a topic's former keys); completions of topics
 * that were later retired are kept in the database and reported, not counted.
 */
export function computeProgress(roadmap: Pick<Roadmap, 'stages'>, doc: ProgressDoc | null) {
  const topics = roadmap.stages.flatMap((stage) =>
    stage.topics.map((topic) => ({ ...topic, stageKey: stage.key, optional: topic.optional ?? false })),
  )

  const currentKeyFor = new Map<string, string>()
  for (const topic of topics) {
    currentKeyFor.set(topic.key, topic.key)
    for (const former of topic.formerKeys ?? []) currentKeyFor.set(former, topic.key)
  }

  const completedAt = new Map<string, Date>()
  let retiredCompletions = 0
  for (const completion of doc?.completedTopics ?? []) {
    const key = currentKeyFor.get(completion.topicKey)
    if (!key) retiredCompletions += 1
    else if (!completedAt.has(key)) completedAt.set(key, completion.completedAt)
  }
  const isDone = (key: string) => completedAt.has(key)

  const stages = roadmap.stages.map((stage) => {
    const required = stage.topics.filter((topic) => !topic.optional)
    const optional = stage.topics.filter((topic) => topic.optional)
    const completed = required.filter((topic) => isDone(topic.key)).length
    const optionalCompleted = optional.filter((topic) => isDone(topic.key)).length
    return {
      key: stage.key,
      completed,
      total: required.length,
      optionalCompleted,
      optionalTotal: optional.length,
      remainingHours: required.filter((topic) => !isDone(topic.key)).reduce((sum, topic) => sum + topic.hours, 0),
      status:
        completed === required.length
          ? ('completed' as const)
          : completed + optionalCompleted > 0
            ? ('in-progress' as const)
            : ('not-started' as const),
    }
  })

  const required = topics.filter((topic) => !topic.optional)
  const completedRequired = required.filter((topic) => isDone(topic.key)).length
  const remainingHours = required.filter((topic) => !isDone(topic.key)).reduce((sum, topic) => sum + topic.hours, 0)

  // Resume after the last topic the learner worked on, falling back to the first gap.
  const lastKey = doc?.lastTopicKey ? currentKeyFor.get(doc.lastTopicKey) : undefined
  const lastIndex = lastKey ? topics.findIndex((topic) => topic.key === lastKey) : -1
  const pending = required.filter((topic) => !isDone(topic.key))
  // Starting at the last topic itself means a reopened topic becomes the place to resume.
  const resumeTopic =
    topics.slice(Math.max(lastIndex, 0)).find((topic) => !topic.optional && !isDone(topic.key)) ?? pending[0] ?? null
  const upNextStart = resumeTopic ? pending.indexOf(resumeTopic) : 0
  const upNext = [...pending.slice(upNextStart), ...pending.slice(0, upNextStart)]
    .slice(0, 3)
    .map((topic) => ({ key: topic.key, title: topic.title, stageKey: topic.stageKey }))

  const pace = (doc?.weeklyPace ?? null) as WeeklyPace | null
  const schedule =
    pace && remainingHours > 0
      ? {
          weeklyPace: pace,
          weeksMin: Math.ceil(remainingHours / paceHours[pace][1]),
          weeksMax: Math.ceil(remainingHours / paceHours[pace][0]),
        }
      : null

  return {
    preferences: {
      startingLevel: (doc?.startingLevel ?? null) as StartingLevel | null,
      weeklyPace: pace,
    },
    completedTopics: [...completedAt].map(([topicKey, at]) => ({ topicKey, completedAt: at })),
    overall: {
      completed: completedRequired,
      total: required.length,
      // Floored, so 100% only ever means every required topic is complete.
      percent: required.length ? Math.floor((completedRequired / required.length) * 100) : 0,
      optionalCompleted: topics.filter((topic) => topic.optional && isDone(topic.key)).length,
      optionalTotal: topics.length - required.length,
      requiredHours: required.reduce((sum, topic) => sum + topic.hours, 0),
      remainingHours,
    },
    stages,
    stagesCompleted: stages.filter((stage) => stage.status === 'completed').length,
    totalStages: stages.length,
    currentStageKey: resumeTopic?.stageKey ?? null,
    resume: resumeTopic ? { stageKey: resumeTopic.stageKey, topicKey: resumeTopic.key, title: resumeTopic.title } : null,
    upNext,
    lastActivityAt: doc?.lastActivityAt ?? null,
    retiredCompletions,
    schedule,
  }
}

async function progressFor(user: UserDocument, slug: CareerPathSlug) {
  const { roadmap } = await loadRoadmapForProgress(slug)
  const doc = await CareerProgressModel.findOne({ user: user._id, careerSlug: slug }).lean()
  return {
    careerSlug: slug,
    isPrimary: user.profile.careerPath === slug,
    ...computeProgress(roadmap, doc),
  }
}

export type RoadmapProgress = Awaited<ReturnType<typeof progressFor>>

export const getProgress = progressFor

function findTopic(roadmap: Pick<Roadmap, 'stages'>, key: string) {
  for (const stage of roadmap.stages) {
    for (const topic of stage.topics) {
      if (topic.key === key || topic.formerKeys?.includes(key)) return topic
    }
  }
  return null
}

/** Creates the learner's progress record for a roadmap if it does not exist yet. */
async function ensureProgress(user: UserDocument, slug: CareerPathSlug) {
  await CareerProgressModel.updateOne(
    { user: user._id, careerSlug: slug },
    { $setOnInsert: { user: user._id, careerSlug: slug } },
    { upsert: true },
  )
}

export async function completeTopic(user: UserDocument, slug: CareerPathSlug, topicKey: string) {
  const { roadmap } = await loadRoadmapForProgress(slug)
  const topic = findTopic(roadmap, topicKey)
  if (!topic) throw topicNotFound()

  await ensureProgress(user, slug)
  const now = new Date()
  // Idempotent: a topic that is already complete keeps its original date.
  await CareerProgressModel.updateOne(
    { user: user._id, careerSlug: slug, 'completedTopics.topicKey': { $nin: [topic.key, ...topic.formerKeys] } },
    { $push: { completedTopics: { topicKey: topic.key, completedAt: now } } },
  )
  await CareerProgressModel.updateOne(
    { user: user._id, careerSlug: slug },
    { $set: { lastTopicKey: topic.key, lastActivityAt: now } },
  )
  return progressFor(user, slug)
}

export async function uncompleteTopic(user: UserDocument, slug: CareerPathSlug, topicKey: string) {
  const { roadmap } = await loadRoadmapForProgress(slug)
  const topic = findTopic(roadmap, topicKey)
  // Retired topics can still be cleared, so learners stay in control of their record.
  const keys = topic ? [topic.key, ...topic.formerKeys] : [topicKey]
  const result = await CareerProgressModel.updateOne(
    { user: user._id, careerSlug: slug, 'completedTopics.topicKey': { $in: keys } },
    {
      $pull: { completedTopics: { topicKey: { $in: keys } } },
      $set: { lastTopicKey: topic?.key ?? null, lastActivityAt: new Date() },
    },
  )
  if (!topic && result.matchedCount === 0) throw topicNotFound()
  return progressFor(user, slug)
}

export async function updatePreferences(
  user: UserDocument,
  slug: CareerPathSlug,
  preferences: { startingLevel?: StartingLevel | null; weeklyPace?: WeeklyPace | null },
) {
  await loadRoadmapForProgress(slug)
  await ensureProgress(user, slug)
  await CareerProgressModel.updateOne({ user: user._id, careerSlug: slug }, { $set: preferences })
  return progressFor(user, slug)
}

/** A short summary used by the dashboard and profile: where the learner is on a roadmap. */
export function summarise(progress: RoadmapProgress, roadmap: Pick<Roadmap, 'stages'>) {
  const stageTitle = (key: string | null) => roadmap.stages.find((stage) => stage.key === key)?.title ?? null
  return {
    careerSlug: progress.careerSlug,
    isPrimary: progress.isPrimary,
    overall: progress.overall,
    stagesCompleted: progress.stagesCompleted,
    totalStages: progress.totalStages,
    stages: progress.stages.map((stage) => ({
      key: stage.key,
      title: stageTitle(stage.key) ?? stage.key,
      status: stage.status,
      completed: stage.completed,
      total: stage.total,
    })),
    currentStage: progress.currentStageKey
      ? { key: progress.currentStageKey, title: stageTitle(progress.currentStageKey) }
      : null,
    resume: progress.resume,
    upNext: progress.upNext,
    lastActivityAt: progress.lastActivityAt,
  }
}

export type RoadmapSummary = ReturnType<typeof summarise>

/** Summaries of every roadmap the learner has touched, plus their primary path. */
export async function listProgress(user: UserDocument) {
  const docs = await CareerProgressModel.find({ user: user._id }, { careerSlug: 1 }).lean()
  const slugs = new Set<CareerPathSlug>(docs.map((doc) => doc.careerSlug as CareerPathSlug))
  if (user.profile.careerPath) slugs.add(user.profile.careerPath as CareerPathSlug)

  const summaries = await Promise.all(
    [...slugs].map(async (slug) => {
      const { roadmap } = await loadRoadmapForProgress(slug)
      return summarise(await progressFor(user, slug), roadmap)
    }),
  )
  return summaries.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
}

/** The primary roadmap's summary, or null when no path is chosen. */
export async function primarySummary(user: UserDocument) {
  const slug = user.profile.careerPath as CareerPathSlug | null
  if (!slug) return null
  const { roadmap } = await loadRoadmapForProgress(slug)
  return summarise(await progressFor(user, slug), roadmap)
}
