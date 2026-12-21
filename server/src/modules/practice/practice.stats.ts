import type { Types } from 'mongoose'
import { careerPathSlugs, type CareerPathSlug } from '../../config/catalog.js'
import { AppError } from '../../lib/errors.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { CareerProgressModel } from '../careers/careerProgress.model.js'
import { listedCareers } from '../careers/careers.service.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { CourseModel } from '../courses/course.model.js'
import { EnrollmentModel } from '../courses/enrollment.model.js'
import type { UserDocument } from '../users/user.model.js'
import { type Difficulty, difficulties, type Exercise, PracticeSessionModel, PracticeSetModel, type PracticeSetRecord, PracticeTopicStatModel } from './practice.models.js'

/* ---------- Topic results and the review schedule ---------- */

/** Days until the next review for each Leitner box (1 = tomorrow). */
const BOX_DAYS = [0, 1, 3, 7, 14, 30]
const DAY = 86_400_000

/**
 * Records one marked answer against each of its topics. A right answer moves
 * the topic's next review further away; a wrong one brings it back to
 * tomorrow; a partial one keeps it where it is.
 */
export async function recordTopicResult(userId: Types.ObjectId, e: Exercise, score: number, career: string | null) {
  const now = new Date()
  for (const label of e.topics.slice(0, 5)) {
    const topic = label.trim().toLowerCase().slice(0, 80)
    if (!topic) continue
    const stat =
      (await PracticeTopicStatModel.findOne({ user: userId, topic })) ??
      new PracticeTopicStatModel({ user: userId, topic, label: label.trim().slice(0, 80), career })
    stat.attempts += 1
    if (score >= 1) stat.correct += 1
    else if (score > 0) stat.partial += 1
    stat.recent = [...stat.recent, score >= 1 ? 1 : score > 0 ? 0.5 : 0].slice(-10)
    const d = stat.byDifficulty?.[e.difficulty as Difficulty]
    if (d) {
      d.attempts += 1
      d.score += score
    }
    stat.box = score >= 1 ? Math.min(5, stat.box + 1) : score > 0 ? stat.box : 1
    stat.dueAt = new Date(now.getTime() + BOX_DAYS[stat.box]! * DAY)
    stat.lastAt = now
    try {
      await stat.save()
    } catch (error) {
      // Two answers on the same new topic at once: the other one created it; count this one there.
      if ((error as { code?: number }).code !== 11000) throw error
      await PracticeTopicStatModel.updateOne({ user: userId, topic }, { $inc: { attempts: 1, correct: score >= 1 ? 1 : 0, partial: score > 0 && score < 1 ? 1 : 0 }, $set: { lastAt: now } })
    }
  }
}

const accuracyOf = (s: { attempts: number; correct: number; partial: number }) => (s.attempts ? (s.correct + s.partial * 0.5) / s.attempts : 0)
const pct = (n: number) => Math.round(n * 100)

/* ---------- Analytics ---------- */

const STRONG_MIN = 5
const WEAK_MIN = 3

export async function practiceStats(userId: Types.ObjectId) {
  const [stats, sessionTotals, answers, recent] = await Promise.all([
    PracticeTopicStatModel.find({ user: userId }).sort({ lastAt: -1 }).limit(200).lean(),
    PracticeSessionModel.aggregate<{ _id: string; n: number }>([{ $match: { user: userId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    PracticeSessionModel.aggregate<{ difficulty: string | null; type: string | null; status: string; score: number | null; submittedAt: Date }>([
      { $match: { user: userId } },
      { $unwind: '$answers' },
      { $match: { 'answers.submittedAt': { $ne: null } } },
      { $sort: { 'answers.submittedAt': -1 } },
      { $limit: 2000 },
      { $project: { _id: 0, difficulty: '$answers.difficulty', type: '$answers.type', status: '$answers.result.status', score: '$answers.result.score', submittedAt: '$answers.submittedAt' } },
    ]),
    PracticeSessionModel.find({ user: userId, status: 'completed' }, { setTitle: 1, completedAt: 1, answers: { submittedAt: 1, result: { status: 1, score: 1 } } })
      .sort({ completedAt: -1 })
      .limit(6)
      .lean(),
  ])

  const graded = answers.filter((a) => a.status && a.status !== 'ungraded')
  const points = graded.reduce((sum, a) => sum + (a.score ?? 0), 0)
  const byDifficulty = difficulties.map((d) => {
    const rows = graded.filter((a) => a.difficulty === d)
    return { difficulty: d, answered: rows.length, accuracy: rows.length ? pct(rows.reduce((s, a) => s + (a.score ?? 0), 0) / rows.length) : null }
  })

  // Weekly accuracy for the last eight weeks (Monday-based, UTC).
  const monday = (date: Date) => {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
    return d.toISOString().slice(0, 10)
  }
  const thisWeek = monday(new Date())
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(`${thisWeek}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() - (7 - i) * 7)
    return d.toISOString().slice(0, 10)
  })
  const overTime = weeks.map((week) => {
    const rows = graded.filter((a) => monday(new Date(a.submittedAt)) === week)
    return { week, answered: rows.length, accuracy: rows.length ? pct(rows.reduce((s, a) => s + (a.score ?? 0), 0) / rows.length) : null }
  })

  const topicView = (s: (typeof stats)[number]) => ({
    topic: s.label,
    attempts: s.attempts,
    accuracy: pct(accuracyOf(s)),
    dueAt: s.dueAt?.toISOString() ?? null,
    lastAt: s.lastAt?.toISOString() ?? null,
  })
  const strongest = stats
    .filter((s) => s.attempts >= STRONG_MIN && accuracyOf(s) >= 0.8)
    .sort((a, b) => accuracyOf(b) - accuracyOf(a) || b.attempts - a.attempts)
    .slice(0, 5)
    .map(topicView)
  const needsWork = stats
    .filter((s) => s.attempts >= WEAK_MIN && accuracyOf(s) < 0.6)
    .sort((a, b) => accuracyOf(a) - accuracyOf(b))
    .slice(0, 5)
    .map(topicView)
  const dueNow = stats.filter((s) => s.dueAt && s.dueAt.getTime() <= Date.now()).length

  const count = (status: string) => sessionTotals.find((t) => t._id === status)?.n ?? 0
  return {
    sessions: { completed: count('completed'), inProgress: count('in-progress') },
    answered: answers.length,
    graded: graded.length,
    accuracy: graded.length ? pct(points / graded.length) : null,
    topicsPractised: stats.length,
    dueForReview: dueNow,
    strongest,
    needsWork,
    topics: stats.slice(0, 30).map(topicView),
    byDifficulty,
    overTime,
    recent: recent.map((s) => {
      const g = s.answers.filter((a) => a.result && a.result.status !== 'ungraded')
      return {
        id: String(s._id),
        title: s.setTitle,
        completedAt: s.completedAt?.toISOString() ?? null,
        answered: s.answers.filter((a) => a.submittedAt).length,
        total: s.answers.length,
        scorePercent: g.length ? pct(g.reduce((sum, a) => sum + (a.result?.score ?? 0), 0) / g.length) : null,
      }
    }),
    thresholds: { strongMinAttempts: STRONG_MIN, weakMinAttempts: WEAK_MIN },
  }
}

/* ---------- Recommendations ---------- */

const MISSED_WINDOW_DAYS = 60

async function missedExercises(userId: Types.ObjectId, limit: number) {
  const since = new Date(Date.now() - MISSED_WINDOW_DAYS * DAY)
  const rows = await PracticeSessionModel.aggregate<{ set: Types.ObjectId; key: string; at: Date }>([
    { $match: { user: userId, updatedAt: { $gte: since } } },
    { $unwind: '$answers' },
    { $match: { 'answers.submittedAt': { $gte: since }, 'answers.result.status': { $in: ['incorrect', 'partial'] } } },
    { $sort: { 'answers.submittedAt': -1 } },
    { $group: { _id: { set: '$set', key: '$answers.exerciseKey' }, at: { $first: '$answers.submittedAt' } } },
    { $sort: { at: -1 } },
    { $limit: limit },
    { $project: { _id: 0, set: '$_id.set', key: '$_id.key', at: 1 } },
  ])
  return rows
}

interface Recommendation {
  id: string
  kind: 'review-topic' | 'missed' | 'step-up' | 'from-progress' | 'mixed'
  title: string
  reason: string
  topics: string[]
  difficulty: Difficulty | null
  career: string | null
  roadmapTopics: string[]
}

export async function recommendations(user: UserDocument): Promise<Recommendation[]> {
  const out: Recommendation[] = []
  const stats = await PracticeTopicStatModel.find({ user: user._id }).lean()
  const now = Date.now()
  const known = new Set(stats.map((s) => s.topic))
  const levelFor = (s: (typeof stats)[number]): Difficulty => {
    const best = difficulties.filter((d) => (s.byDifficulty?.[d]?.attempts ?? 0) > 0)
    return best.length ? best[0]! : 'beginner'
  }

  // 1. Topics whose review is due, most overdue first.
  for (const s of stats.filter((x) => x.dueAt && x.dueAt.getTime() <= now).sort((a, b) => (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0)).slice(0, 3)) {
    const right = s.correct
    out.push({
      id: `due:${s.topic}`,
      kind: 'review-topic',
      title: `Review ${s.label}`,
      reason: `Due for review. So far: ${right} of ${s.attempts} answer${s.attempts === 1 ? '' : 's'} fully right.`,
      topics: [s.label],
      difficulty: levelFor(s),
      career: s.career ?? null,
      roadmapTopics: [],
    })
  }

  // 2. Questions answered wrongly: practise them again, no AI needed.
  const missed = await missedExercises(user._id, 20)
  if (missed.length >= 2) {
    out.push({
      id: 'missed',
      kind: 'missed',
      title: `Retry ${missed.length} question${missed.length === 1 ? '' : 's'} you missed`,
      reason: `From your sessions in the last ${MISSED_WINDOW_DAYS} days. These are the same questions, so no new set is generated.`,
      topics: [],
      difficulty: null,
      career: null,
      roadmapTopics: [],
    })
  }

  // 3. Doing well at one level: suggest the next one up. Needs several recent answers, not one.
  for (const s of stats) {
    if (out.filter((r) => r.kind === 'step-up').length >= 2) break
    const last = s.recent.slice(-5)
    if (last.length < 5 || last.reduce((a, b) => a + b, 0) / last.length < 0.8) continue
    const levels = difficulties.filter((d) => (s.byDifficulty?.[d]?.attempts ?? 0) >= 3)
    const top = levels[levels.length - 1]
    if (!top || top === 'advanced') continue
    const next = difficulties[difficulties.indexOf(top) + 1]!
    out.push({
      id: `up:${s.topic}`,
      kind: 'step-up',
      title: `Try ${next} ${s.label}`,
      reason: `Your last five answers on ${s.label} were mostly right at ${top} level.`,
      topics: [s.label],
      difficulty: next,
      career: s.career ?? null,
      roadmapTopics: [],
    })
  }

  // 4. Roadmap topics completed recently but never practised.
  const career = user.profile.careerPath as CareerPathSlug | null
  if (career) {
    const progress = await CareerProgressModel.findOne({ user: user._id, careerSlug: career }, { completedTopics: 1 }).lean()
    const done = [...(progress?.completedTopics ?? [])].sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
    if (done.length) {
      const careerDoc = await CareerPathModel.findOne({ slug: career }, { _id: 1 }).lean()
      const roadmap = careerDoc ? await RoadmapModel.findOne({ careerPath: careerDoc._id }, { 'stages.topics.key': 1, 'stages.topics.title': 1 }).lean() : null
      const titles = new Map((roadmap?.stages ?? []).flatMap((st) => st.topics.map((t) => [t.key, t.title] as const)))
      const fresh = done.filter((d) => titles.has(d.topicKey) && !known.has(titles.get(d.topicKey)!.toLowerCase())).slice(0, 4)
      if (fresh.length) {
        out.push({
          id: 'progress',
          kind: 'from-progress',
          title: 'Practise what you completed',
          reason: `You marked ${fresh.length === 1 ? 'this topic' : 'these topics'} complete on your roadmap but haven’t practised ${fresh.length === 1 ? 'it' : 'them'} yet.`,
          topics: fresh.map((d) => titles.get(d.topicKey)!),
          difficulty: null,
          career,
          roadmapTopics: fresh.map((d) => d.topicKey),
        })
      }
    }
  }

  // 5. A mixed review across several practised topics.
  if (stats.length >= 3 && !out.some((r) => r.kind === 'review-topic')) {
    const pick = [...stats].sort((a, b) => accuracyOf(a) - accuracyOf(b)).slice(0, 4)
    out.push({
      id: 'mixed',
      kind: 'mixed',
      title: 'Mixed review',
      reason: 'A mix of topics you have practised, weighted towards the ones with the most mistakes.',
      topics: pick.map((s) => s.label),
      difficulty: null,
      career: null,
      roadmapTopics: [],
    })
  }
  return out.slice(0, 6)
}

/** A set built from the learner's own missed questions: copies, no AI call. */
export async function createReviewSet(userId: Types.ObjectId) {
  const missed = await missedExercises(userId, 10)
  if (!missed.length) throw new AppError(409, 'NOTHING_TO_REVIEW', 'There are no missed questions from the last 60 days to review.')
  const sets = await PracticeSetModel.find({ user: userId, _id: { $in: [...new Set(missed.map((m) => String(m.set)))] } }).lean<PracticeSetRecord[]>()
  const exercises = missed
    .map((m) => sets.find((s) => s._id.equals(m.set))?.exercises.find((e) => e.key === m.key))
    .filter((e): e is Exercise => Boolean(e))
    .map((e, i) => ({ ...e, key: `e${i + 1}` }))
  if (!exercises.length) throw new AppError(409, 'NOTHING_TO_REVIEW', 'The sets those questions came from were deleted.')
  const counts = new Map<string, number>()
  for (const e of exercises) counts.set(e.difficulty, (counts.get(e.difficulty) ?? 0) + 1)
  const difficulty = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0] as Difficulty
  const topics = [...new Set(exercises.flatMap((e) => e.topics))].slice(0, 12)
  const set = await PracticeSetModel.create({
    user: userId,
    title: 'Review: questions you missed',
    origin: 'review',
    topics: topics.map((label) => ({ label, kind: 'review' })),
    settings: { count: exercises.length, difficulty, duration: 0, families: [], focus: 'understanding' },
    exercises,
  })
  return { setId: String(set._id) }
}

/* ---------- What the learner can pick from ---------- */

export async function practiceSources(user: UserDocument, careerParam: string | null) {
  const progress = await CareerProgressModel.find({ user: user._id }, { careerSlug: 1, completedTopics: 1 }).lean()
  const careers = await CareerPathModel.find(listedCareers, { slug: 1, title: 1 }).sort({ order: 1, title: 1 }).lean()
  const primary = user.profile.careerPath ?? null
  const chosen = (careerParam && (careerPathSlugs as readonly string[]).includes(careerParam) ? careerParam : null) ?? primary ?? progress[0]?.careerSlug ?? null

  let roadmap: { career: string; stages: Array<{ key: string; title: string; topics: Array<{ key: string; title: string; done: boolean }> }> } | null = null
  if (chosen) {
    const career = careers.find((c) => c.slug === chosen)
    const doc = career ? await RoadmapModel.findOne({ careerPath: career._id }, { 'stages.key': 1, 'stages.title': 1, 'stages.topics.key': 1, 'stages.topics.title': 1 }).lean() : null
    const done = new Set(progress.find((p) => p.careerSlug === chosen)?.completedTopics.map((t) => t.topicKey) ?? [])
    if (doc) roadmap = { career: chosen, stages: doc.stages.map((s) => ({ key: s.key, title: s.title, topics: s.topics.map((t) => ({ key: t.key, title: t.title, done: done.has(t.key) })) })) }
  }

  const enrollments = await EnrollmentModel.find({ user: user._id }, { course: 1, completedLessons: 1 }).sort({ updatedAt: -1 }).limit(12).lean()
  const courses = enrollments.length
    ? await CourseModel.find({ _id: { $in: enrollments.map((e) => e.course) } }, { slug: 1, title: 1, 'modules.key': 1, 'modules.title': 1, 'modules.lessons.key': 1, 'modules.lessons.title': 1 }).lean()
    : []

  return {
    primaryCareer: primary,
    careers: careers.map((c) => ({ slug: c.slug, title: c.title, hasProgress: progress.some((p) => p.careerSlug === c.slug && p.completedTopics.length > 0) })),
    roadmap,
    courses: enrollments
      .map((en) => {
        const c = courses.find((x) => x._id.equals(en.course))
        if (!c) return null
        const done = new Set(en.completedLessons.map((l) => l.lessonKey))
        return { slug: c.slug, title: c.title, modules: c.modules.map((m) => ({ key: m.key, title: m.title, lessons: m.lessons.map((l) => ({ key: l.key, title: l.title, done: done.has(l.key) })) })) }
      })
      .filter(Boolean),
  }
}
