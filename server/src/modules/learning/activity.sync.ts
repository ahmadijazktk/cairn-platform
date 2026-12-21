import type { Types } from 'mongoose'
import { addDays, parseIsoDate, toIsoDate } from '../../lib/dates.js'
import { localDate } from '../../lib/timezone.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { CareerProgressModel } from '../careers/careerProgress.model.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { CourseModel } from '../courses/course.model.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import { ProjectModel } from '../projects/project.model.js'
import { SubmissionModel } from '../projects/submission.model.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { StudySessionModel } from './studySession.model.js'
import { PracticeSessionModel } from '../practice/practice.models.js'
import { type ActivityKind, LearningActivityModel } from './tracking.models.js'

interface Wanted {
  key: string
  kind: ActivityKind
  date: string
  at: Date
  label: string
  context: string | null
  minutes: number | null
  countsForStreak: boolean
}

const latest = (dates: Date[]) => new Date(Math.max(...dates.map((d) => d.getTime())))

/** Completed roadmap topics, labelled with their current titles. */
async function topicActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const progress = await CareerProgressModel.find({ user: userId, 'completedTopics.0': { $exists: true } }, { careerSlug: 1, completedTopics: 1 }).lean()
  if (!progress.length) return []
  const careers = await CareerPathModel.find({ slug: { $in: progress.map((p) => p.careerSlug) } }, { slug: 1 }).lean()
  const roadmaps = await RoadmapModel.find({ careerPath: { $in: careers.map((c) => c._id) } }, { careerPath: 1, 'stages.topics.key': 1, 'stages.topics.title': 1, 'stages.topics.formerKeys': 1 }).lean()
  const titles = new Map<string, string>()
  for (const roadmap of roadmaps) {
    const slug = careers.find((c) => c._id.equals(roadmap.careerPath))?.slug
    for (const stage of roadmap.stages)
      for (const topic of stage.topics) for (const key of [topic.key, ...(topic.formerKeys ?? [])]) titles.set(`${slug}:${key}`, topic.title)
  }
  return progress.flatMap((p) =>
    p.completedTopics.map((c) => ({
      key: `topic:${p.careerSlug}:${c.topicKey}`,
      kind: 'topic' as const,
      date: localDate(c.completedAt, zone),
      at: c.completedAt,
      label: titles.get(`${p.careerSlug}:${c.topicKey}`) ?? 'A roadmap topic',
      context: p.careerSlug,
      minutes: null,
      countsForStreak: true,
    })),
  )
}

/** Completed lessons, and whole courses once every current lesson is done. */
async function courseActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const enrollments = await EnrollmentModel.find({ user: userId, 'completedLessons.0': { $exists: true } }, { course: 1, completedLessons: 1 }).lean()
  if (!enrollments.length) return []
  const courses = await CourseModel.find({ _id: { $in: enrollments.map((e) => e.course) } }, { slug: 1, title: 1, 'modules.lessons.key': 1, 'modules.lessons.title': 1 }).lean()
  const out: Wanted[] = []
  for (const enrollment of enrollments) {
    const course = courses.find((c) => c._id.equals(enrollment.course))
    if (!course) continue
    const lessons = course.modules.flatMap((m) => m.lessons)
    const done = new Map(enrollment.completedLessons.map((c) => [c.lessonKey, c.completedAt]))
    for (const lesson of lessons) {
      const at = done.get(lesson.key)
      if (!at) continue
      out.push({ key: `lesson:${course.slug}:${lesson.key}`, kind: 'lesson', date: localDate(at, zone), at, label: lesson.title, context: course.slug, minutes: null, countsForStreak: true })
    }
    if (lessons.length && lessons.every((l) => done.has(l.key))) {
      const at = latest(lessons.map((l) => done.get(l.key) as Date))
      out.push({ key: `course:${course.slug}`, kind: 'course', date: localDate(at, zone), at, label: course.title, context: course.slug, minutes: null, countsForStreak: true })
    }
  }
  return out
}

/** Submitted quiz attempts. Retaking the same quiz on the same day counts once. */
async function quizActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const attempts = await QuizAttemptModel.find({ user: userId, status: 'submitted' }, { quizSlug: 1, quizTitle: 1, submittedAt: 1 }).sort({ submittedAt: 1 }).lean()
  const out = new Map<string, Wanted>()
  for (const attempt of attempts) {
    const at = attempt.submittedAt as Date
    const date = localDate(at, zone)
    const key = `quiz:${attempt.quizSlug}:${date}`
    if (!out.has(key)) out.set(key, { key, kind: 'quiz', date, at, label: attempt.quizTitle, context: attempt.quizSlug, minutes: null, countsForStreak: true })
  }
  return [...out.values()]
}

/** Project tasks, finished milestones, completed projects and submissions. */
async function projectActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const [mine, submissions] = await Promise.all([
    UserProjectModel.find({ user: userId, $or: [{ 'completedTasks.0': { $exists: true } }, { completedAt: { $ne: null } }] }, { project: 1, projectSlug: 1, completedTasks: 1, completedAt: 1, status: 1 }).lean(),
    SubmissionModel.find({ user: userId }, { project: 1, projectSlug: 1, createdAt: 1 }).lean(),
  ])
  if (!mine.length && !submissions.length) return []
  const ids = [...mine.map((m) => m.project), ...submissions.map((s) => s.project)]
  const projects = await ProjectModel.find({ _id: { $in: ids } }, { slug: 1, title: 1, 'milestones.key': 1, 'milestones.title': 1, 'milestones.tasks.key': 1, 'milestones.tasks.title': 1 }).lean()
  const out: Wanted[] = []
  for (const up of mine) {
    const project = projects.find((p) => p._id.equals(up.project))
    if (!project) continue
    const done = new Map(up.completedTasks.map((t) => [t.taskKey, t.completedAt]))
    for (const milestone of project.milestones) {
      for (const task of milestone.tasks) {
        const at = done.get(task.key)
        if (at) out.push({ key: `task:${project.slug}:${task.key}`, kind: 'task', date: localDate(at, zone), at, label: task.title, context: project.slug, minutes: null, countsForStreak: true })
      }
      if (milestone.tasks.length && milestone.tasks.every((t) => done.has(t.key))) {
        const at = latest(milestone.tasks.map((t) => done.get(t.key) as Date))
        out.push({ key: `milestone:${project.slug}:${milestone.key}`, kind: 'milestone', date: localDate(at, zone), at, label: `${milestone.title} (${project.title})`, context: project.slug, minutes: null, countsForStreak: true })
      }
    }
    if (up.status === 'completed' && up.completedAt) {
      out.push({ key: `project:${project.slug}`, kind: 'project', date: localDate(up.completedAt, zone), at: up.completedAt, label: project.title, context: project.slug, minutes: null, countsForStreak: true })
    }
  }
  for (const submission of submissions) {
    const project = projects.find((p) => p._id.equals(submission.project))
    out.push({ key: `submission:${submission.projectSlug}`, kind: 'submission', date: localDate(submission.createdAt, zone), at: submission.createdAt, label: project?.title ?? 'A project', context: submission.projectSlug, minutes: null, countsForStreak: true })
  }
  return out
}

/**
 * Logged study sessions keep the day the learner chose. A session logged for
 * a day more than one day before it was logged counts towards totals and goals
 * of that week, but not towards a streak, so a streak cannot be backfilled.
 */
async function sessionActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const sessions = await StudySessionModel.find({ user: userId }, { date: 1, minutes: 1, topic: 1, createdAt: 1 }).lean()
  return sessions.map((s) => {
    const loggedOn = parseIsoDate(localDate(s.createdAt as Date, zone)) as Date
    return {
      key: `session:${String(s._id)}`,
      kind: 'session' as const,
      date: s.date,
      at: s.createdAt as Date,
      label: s.topic,
      context: null,
      minutes: s.minutes,
      countsForStreak: s.date >= toIsoDate(addDays(loggedOn, -1)),
    }
  })
}

/**
 * Finished practice sessions in which at least one answer was submitted. One
 * session is one activity, however many questions it had, and practising the
 * same set again is a new session (it is new practice), never a re-count.
 */
async function practiceActivities(userId: Types.ObjectId, zone: string): Promise<Wanted[]> {
  const sessions = await PracticeSessionModel.find(
    // $type, not $ne: null: on an array, $ne: null would require every answer to be submitted.
    { user: userId, status: 'completed', completedAt: { $ne: null }, 'answers.submittedAt': { $type: 'date' } },
    { setTitle: 1, completedAt: 1 },
  ).lean()
  return sessions.map((s) => ({
    key: `practice:${String(s._id)}`,
    kind: 'practice' as const,
    date: localDate(s.completedAt as Date, zone),
    at: s.completedAt as Date,
    label: s.setTitle,
    context: String(s._id),
    minutes: null,
    countsForStreak: true,
  }))
}

/**
 * Brings the ledger in line with what the learner has actually completed:
 * new completions are added, undone ones are revoked, and re-done ones are
 * restored with their original date. Safe to run at any time and in parallel
 * (the unique key absorbs races). Returns the newly added activities.
 */
export async function syncActivities(userId: Types.ObjectId, zone: string) {
  const groups = await Promise.all([
    topicActivities(userId, zone),
    courseActivities(userId, zone),
    quizActivities(userId, zone),
    projectActivities(userId, zone),
    sessionActivities(userId, zone),
    practiceActivities(userId, zone),
  ])
  const wanted = new Map(groups.flat().map((w) => [w.key, w]))
  const existing = await LearningActivityModel.find({ user: userId }, { key: 1, revokedAt: 1 }).lean()
  const known = new Map(existing.map((e) => [e.key, e]))

  const added = [...wanted.values()].filter((w) => !known.has(w.key))
  const restore = existing.filter((e) => e.revokedAt && wanted.has(e.key)).map((e) => e._id)
  const revoke = existing.filter((e) => !e.revokedAt && !wanted.has(e.key)).map((e) => e._id)

  if (added.length) {
    try {
      await LearningActivityModel.insertMany(
        added.map((a) => ({ ...a, user: userId })),
        { ordered: false },
      )
    } catch (error) {
      // A parallel sync inserted some of the same keys: those are already recorded.
      if ((error as { code?: number }).code !== 11000 && !String((error as Error).message).includes('E11000')) throw error
    }
  }
  if (restore.length) await LearningActivityModel.updateMany({ _id: { $in: restore } }, { $set: { revokedAt: null } })
  if (revoke.length) await LearningActivityModel.updateMany({ _id: { $in: revoke } }, { $set: { revokedAt: new Date() } })

  return { added, changed: added.length + restore.length + revoke.length > 0 }
}
