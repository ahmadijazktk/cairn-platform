import type { Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import type { CareerProfileContent, StageContent, TopicContent } from '../../content/types.js'
import { AppError } from '../../lib/errors.js'
import { CareerPathModel } from './careerPath.model.js'
import { RoadmapModel } from './roadmap.model.js'

/*
 * Read access to the shared career catalogue. Content is public: anyone may
 * explore every career and every roadmap without signing in.
 */

/** A career as stored: the authored profile plus its id and display order. */
export type CareerRecord = CareerProfileContent & { _id: Types.ObjectId; order: number; status?: 'published' | 'draft'; managedBy?: 'seed' | 'admin' }

/** Careers shown in listings and recommendations. Documents written before statuses existed count as published. */
export const listedCareers = { status: { $ne: 'draft' as const } }

/** A roadmap as stored. Topic arrays default to empty in the database. */
export type TopicRecord = TopicContent & { prerequisites: string[]; formerKeys: string[] }
export type StageRecord = Omit<StageContent, 'topics'> & { topics: TopicRecord[] }
export interface RoadmapRecord {
  _id: Types.ObjectId
  careerPath: Types.ObjectId
  version: number
  contentHash: string
  stages: StageRecord[]
  retiredTopicKeys: string[]
  updatedAt?: Date
}

type CareerDoc = CareerRecord
type RoadmapDoc = RoadmapRecord
type Roadmap = RoadmapRecord
type RoadmapTopic = TopicRecord

export const careerNotFound = () => new AppError(404, 'CAREER_NOT_FOUND', 'We couldn’t find that career path.')

function roadmapStats(roadmap: Pick<Roadmap, 'stages'>) {
  const topics = roadmap.stages.flatMap((stage) => stage.topics)
  const required = topics.filter((topic) => !topic.optional)
  return {
    stageCount: roadmap.stages.length,
    topicCount: required.length,
    optionalTopicCount: topics.length - required.length,
    requiredHours: required.reduce((sum, topic) => sum + topic.hours, 0),
  }
}

function serializeSummary(career: CareerDoc, roadmap: Pick<Roadmap, 'stages'> | null) {
  return {
    slug: career.slug,
    title: career.title,
    field: career.field,
    tagline: career.tagline,
    summary: career.summary,
    difficulty: career.difficulty,
    duration: career.duration,
    coreSkills: career.skills?.core ?? [],
    technologies: career.technologies,
    roles: career.roles,
    roadmap: roadmap ? roadmapStats(roadmap) : null,
  }
}

export type CareerSummary = ReturnType<typeof serializeSummary>

function serializeTopic(topic: RoadmapTopic) {
  return {
    key: topic.key,
    title: topic.title,
    summary: topic.summary,
    why: topic.why,
    prerequisites: topic.prerequisites,
    concepts: topic.concepts,
    outcome: topic.outcome,
    hours: topic.hours,
    optional: topic.optional ?? false,
  }
}

function serializeRoadmap(roadmap: RoadmapDoc) {
  return {
    version: roadmap.version,
    updatedAt: roadmap.updatedAt ?? null,
    ...roadmapStats(roadmap),
    stages: roadmap.stages.map((stage) => ({
      key: stage.key,
      title: stage.title,
      level: stage.level,
      description: stage.description,
      objectives: stage.objectives,
      skills: stage.skills,
      technologies: stage.technologies,
      exercises: stage.exercises,
      outcomes: stage.outcomes,
      checkpoint: stage.checkpoint,
      topics: stage.topics.map(serializeTopic),
    })),
  }
}

export async function listCareers() {
  const [careers, roadmaps] = await Promise.all([
    CareerPathModel.find(listedCareers).sort({ order: 1 }).lean<CareerRecord[]>(),
    RoadmapModel.find({}, { careerPath: 1, 'stages.topics.hours': 1, 'stages.topics.optional': 1 }).lean<RoadmapRecord[]>(),
  ])
  const byCareer = new Map(roadmaps.map((roadmap) => [String(roadmap.careerPath), roadmap]))
  return careers.map((career) => serializeSummary(career, byCareer.get(String(career._id)) ?? null))
}

async function findCareer(slug: CareerPathSlug) {
  const career = await CareerPathModel.findOne({ slug }).lean<CareerRecord>()
  if (!career) throw careerNotFound()
  return career
}

export async function findRoadmap(careerId: Types.ObjectId) {
  const roadmap = await RoadmapModel.findOne({ careerPath: careerId }).lean<RoadmapRecord>()
  if (!roadmap) throw new AppError(404, 'ROADMAP_NOT_FOUND', 'This career path does not have a roadmap yet.')
  return roadmap
}

/** Full career information with an outline of its roadmap (stages and topic titles). */
export async function getCareerDetail(slug: CareerPathSlug) {
  const career = await findCareer(slug)
  const roadmap = await findRoadmap(career._id)
  return {
    ...serializeSummary(career, roadmap),
    /** False for draft careers: their pages open for learners already following them, but they are not listed. */
    listed: career.status !== 'draft',
    overview: career.overview,
    dayToDay: career.dayToDay,
    responsibilities: career.responsibilities,
    skills: { core: career.skills?.core ?? [], professional: career.skills?.professional ?? [] },
    prerequisites: career.prerequisites,
    industries: career.industries,
    goodFit: career.goodFit,
    related: career.related,
    outline: roadmap.stages.map((stage) => ({
      key: stage.key,
      title: stage.title,
      level: stage.level,
      description: stage.description,
      requiredHours: stage.topics.filter((topic) => !topic.optional).reduce((sum, topic) => sum + topic.hours, 0),
      topics: stage.topics.map((topic) => ({ key: topic.key, title: topic.title, optional: topic.optional ?? false })),
    })),
  }
}

export type CareerDetail = Awaited<ReturnType<typeof getCareerDetail>>

/** The complete roadmap for a career, with a short summary of the career itself. */
export async function getRoadmap(slug: CareerPathSlug) {
  const career = await findCareer(slug)
  const roadmap = await findRoadmap(career._id)
  return { career: serializeSummary(career, roadmap), roadmap: serializeRoadmap(roadmap) }
}

/** The raw roadmap document for progress calculations. */
export async function loadRoadmapForProgress(slug: CareerPathSlug) {
  const career = await findCareer(slug)
  return { career, roadmap: await findRoadmap(career._id) }
}

export { serializeSummary }
