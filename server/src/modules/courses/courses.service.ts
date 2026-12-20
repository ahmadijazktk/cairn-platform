import type { Types } from 'mongoose'
import type { Difficulty } from '../../content/learning/types.js'
import { AppError } from '../../lib/errors.js'
import { type CourseRecord, CourseModel } from './course.model.js'
import { EnrollmentModel } from './enrollment.model.js'

export const courseNotFound = () => new AppError(404, 'COURSE_NOT_FOUND', 'That course does not exist.')
const lessonNotFound = () => new AppError(404, 'LESSON_NOT_FOUND', 'That lesson is not part of this course.')
const notEnrolled = () =>
  new AppError(409, 'NOT_ENROLLED', 'Enroll in this course before tracking its lessons.')

const lessonsOf = (course: Pick<CourseRecord, 'modules'>) =>
  course.modules.flatMap((m) => m.lessons.map((lesson) => ({ ...lesson, moduleKey: m.key })))

export function serializeCourseSummary(c: CourseRecord) {
  return {
    slug: c.slug,
    title: c.title,
    description: c.description,
    provider: c.provider,
    arrangedBy: c.arrangedBy,
    url: c.url,
    imageUrl: c.imageUrl ?? null,
    careers: c.careers,
    technologies: c.technologies,
    difficulty: c.difficulty,
    pricing: c.pricing,
    language: c.language ?? 'en',
    duration: c.duration ?? null,
    moduleCount: c.modules.length,
    lessonCount: lessonsOf(c).length,
  }
}
export type CourseSummary = ReturnType<typeof serializeCourseSummary>

export function serializeCourseDetail(c: CourseRecord) {
  return {
    ...serializeCourseSummary(c),
    objectives: c.objectives,
    updatedAt: c.updatedAt.toISOString(),
    modules: c.modules.map((m) => ({
      key: m.key,
      title: m.title,
      summary: m.summary ?? null,
      lessons: m.lessons.map((l) => ({
        key: l.key,
        title: l.title,
        url: l.url,
        summary: l.summary ?? null,
        topics: l.topics.map((t) => ({ career: t.career, topicKey: t.topicKey })),
      })),
    })),
  }
}

export interface CourseFilters {
  q?: string
  path?: string
  level?: Difficulty
  price?: string
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export async function listCourses(filters: CourseFilters, page: number, pageSize: number) {
  const query: Record<string, unknown> = { status: 'published' }
  const terms = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  if (terms.length) query.$and = terms.map((term) => ({ searchText: { $regex: escapeRegex(term) } }))
  if (filters.path) query.careers = filters.path
  if (filters.level)
    query.difficulty = filters.level === 'all-levels' ? 'all-levels' : { $in: [filters.level, 'all-levels'] }
  if (filters.price) query.pricing = filters.price

  const [docs, total] = await Promise.all([
    CourseModel.find(query)
      .sort({ order: 1, _id: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<CourseRecord[]>(),
    CourseModel.countDocuments(query),
  ])
  return { items: docs.map(serializeCourseSummary), page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) }
}

export async function getCourse(slug: string) {
  const course = await CourseModel.findOne({ slug, status: 'published' }).lean<CourseRecord>()
  if (!course) throw courseNotFound()
  return course
}

/** Courses that cover a roadmap topic through at least one lesson. */
export async function coursesForRoadmap(career: string) {
  const docs = await CourseModel.find({ status: 'published', 'modules.lessons.topics.career': career }).lean<CourseRecord[]>()
  const byTopic: Record<string, Array<{ slug: string; title: string; lessonKey: string; lessonTitle: string }>> = {}
  for (const course of docs)
    for (const lesson of lessonsOf(course))
      for (const ref of lesson.topics)
        if (ref.career === career)
          (byTopic[ref.topicKey] ??= []).push({ slug: course.slug, title: course.title, lessonKey: lesson.key, lessonTitle: lesson.title })
  return byTopic
}

interface EnrollmentLike {
  completedLessons: Array<{ lessonKey: string; completedAt: Date }>
  lastLessonKey?: string | null
  lastActivityAt?: Date | null
  createdAt?: Date
}

/** Progress calculated from the course's current lessons. */
export function computeCourseProgress(course: CourseRecord, enrollment: EnrollmentLike) {
  const lessons = lessonsOf(course)
  const done = new Set(enrollment.completedLessons.map((c) => c.lessonKey))
  const completed = lessons.filter((l) => done.has(l.key)).length
  const total = lessons.length

  const lastIndex = enrollment.lastLessonKey ? lessons.findIndex((l) => l.key === enrollment.lastLessonKey) : -1
  const next =
    (lastIndex >= 0 ? lessons.slice(lastIndex).find((l) => !done.has(l.key)) : undefined) ??
    lessons.find((l) => !done.has(l.key)) ??
    null

  return {
    enrolled: true as const,
    enrolledAt: enrollment.createdAt?.toISOString() ?? null,
    completedLessons: enrollment.completedLessons
      .filter((c) => lessons.some((l) => l.key === c.lessonKey))
      .map((c) => ({ lessonKey: c.lessonKey, completedAt: c.completedAt.toISOString() })),
    completed,
    total,
    percent: total ? Math.floor((completed / total) * 100) : 0,
    status: completed === 0 ? 'not-started' : completed === total ? 'completed' : 'in-progress',
    modules: course.modules.map((m) => ({
      key: m.key,
      completed: m.lessons.filter((l) => done.has(l.key)).length,
      total: m.lessons.length,
    })),
    resume: next ? { moduleKey: next.moduleKey, lessonKey: next.key, title: next.title, url: next.url } : null,
    lastActivityAt: enrollment.lastActivityAt?.toISOString() ?? null,
  }
}
export type CourseProgress = ReturnType<typeof computeCourseProgress>

/* Enrollment and lesson progress: every query is scoped to the signed-in user's id. */

export async function getCourseProgress(userId: Types.ObjectId, slug: string) {
  const course = await getCourse(slug)
  const enrollment = await EnrollmentModel.findOne({ user: userId, course: course._id }).lean()
  return enrollment ? computeCourseProgress(course, enrollment) : { enrolled: false as const }
}

export async function enroll(userId: Types.ObjectId, slug: string) {
  const course = await getCourse(slug)
  await EnrollmentModel.updateOne(
    { user: userId, course: course._id },
    { $setOnInsert: { user: userId, course: course._id, completedLessons: [], lastActivityAt: new Date() } },
    { upsert: true },
  )
  return getCourseProgress(userId, slug)
}

/** Leaving a course deletes its lesson progress; the UI confirms first. */
export async function unenroll(userId: Types.ObjectId, slug: string) {
  const course = await CourseModel.findOne({ slug }, { _id: 1 }).lean()
  if (!course) throw courseNotFound()
  await EnrollmentModel.deleteOne({ user: userId, course: course._id })
  return { enrolled: false as const }
}

async function requireLesson(userId: Types.ObjectId, slug: string, lessonKey: string) {
  const course = await getCourse(slug)
  if (!lessonsOf(course).some((l) => l.key === lessonKey)) throw lessonNotFound()
  if (!(await EnrollmentModel.exists({ user: userId, course: course._id }))) throw notEnrolled()
  return course
}

export async function completeLesson(userId: Types.ObjectId, slug: string, lessonKey: string) {
  const course = await requireLesson(userId, slug, lessonKey)
  const now = new Date()
  // Idempotent: the guard stops a second completion of the same lesson.
  await EnrollmentModel.updateOne(
    { user: userId, course: course._id, 'completedLessons.lessonKey': { $ne: lessonKey } },
    { $push: { completedLessons: { lessonKey, completedAt: now } } },
  )
  await EnrollmentModel.updateOne(
    { user: userId, course: course._id },
    { $set: { lastLessonKey: lessonKey, lastActivityAt: now } },
  )
  return getCourseProgress(userId, slug)
}

export async function uncompleteLesson(userId: Types.ObjectId, slug: string, lessonKey: string) {
  const course = await requireLesson(userId, slug, lessonKey)
  await EnrollmentModel.updateOne(
    { user: userId, course: course._id },
    { $pull: { completedLessons: { lessonKey } }, $set: { lastLessonKey: lessonKey, lastActivityAt: new Date() } },
  )
  return getCourseProgress(userId, slug)
}

/** The learner's enrolled courses with progress, most recently active first. */
export async function listEnrollments(userId: Types.ObjectId) {
  const enrollments = await EnrollmentModel.find({ user: userId }).sort({ lastActivityAt: -1, createdAt: -1 }).lean()
  const courses = await CourseModel.find({
    _id: { $in: enrollments.map((e) => e.course) },
    status: 'published',
  }).lean<CourseRecord[]>()
  const byId = new Map(courses.map((c) => [String(c._id), c]))
  return enrollments.flatMap((e) => {
    const course = byId.get(String(e.course))
    return course ? [{ course: serializeCourseSummary(course), progress: computeCourseProgress(course, e) }] : []
  })
}
