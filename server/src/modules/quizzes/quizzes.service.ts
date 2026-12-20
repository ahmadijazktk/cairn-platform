import { isValidObjectId, type Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import type { QuestionType, QuizKind, QuizLevel } from '../../content/quizzes/types.js'
import { AppError } from '../../lib/errors.js'
import { type QuestionRecord, type QuizRecord, QuizModel } from './quiz.model.js'
import { type QuizAttemptRecord, QuizAttemptModel } from './quizAttempt.model.js'
import { resourcesForTopic } from '../resources/resources.service.js'
import { checkSelection, isCorrect, scoreOf } from './grading.js'

export const quizNotFound = () => new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz does not exist.')
export const attemptNotFound = () => new AppError(404, 'ATTEMPT_NOT_FOUND', 'That attempt does not exist.')
const alreadySubmitted = () => new AppError(409, 'ATTEMPT_SUBMITTED', 'This attempt has already been submitted.')

/* ---------- Serialisation: answers and explanations only leave the server after submission. ---------- */

const topicOut = (t: { career: string; topicKey: string; title: string }) => ({ career: t.career, topicKey: t.topicKey, title: t.title })

export function serializeQuizSummary(q: QuizRecord) {
  return {
    slug: q.slug,
    title: q.title,
    description: q.description,
    kind: q.kind,
    careers: q.careers,
    technologies: q.technologies,
    stage: q.stage ? { career: q.stage.career, stageKey: q.stage.stageKey, title: q.stage.title } : null,
    difficulty: q.difficulty,
    minutes: q.minutes,
    passingScore: q.passingScore,
    questionCount: q.questions.length,
    topics: q.topics.map(topicOut),
  }
}
export type QuizSummary = ReturnType<typeof serializeQuizSummary>

export const serializeQuizDetail = (q: QuizRecord) => ({ ...serializeQuizSummary(q), instructions: q.instructions })

/** A question as shown while answering: no correct answer, no explanation. */
export function publicQuestion(question: QuestionRecord) {
  return {
    key: question.key,
    type: question.type,
    prompt: question.prompt,
    code: question.code ? { language: question.code.language, source: question.code.source } : null,
    options: question.options.map((o) => ({ key: o.key, text: o.text })),
    difficulty: question.difficulty,
    topic: topicOut(question.topic),
  }
}

function serializeAttempt(a: QuizAttemptRecord) {
  const base = {
    id: String(a._id),
    quiz: { slug: a.quizSlug, title: a.quizTitle, passingScore: a.passingScore },
    status: a.status,
    startedAt: a.startedAt.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    questionCount: a.questions.length,
  }
  const selectedOf = new Map(a.answers.map((answer) => [answer.questionKey, answer]))
  if (a.status !== 'submitted') {
    return {
      ...base,
      score: null,
      passed: null,
      questions: a.questions.map((question) => ({
        ...publicQuestion(question),
        selected: selectedOf.get(question.key)?.selected ?? [],
        answer: null,
        explanation: null,
        isCorrect: null,
      })),
    }
  }
  return {
    ...base,
    score: a.score ? { correct: a.score.correct ?? 0, total: a.score.total ?? 0, percent: a.score.percent ?? 0 } : null,
    passed: a.passed,
    questions: a.questions.map((question) => {
      const answer = selectedOf.get(question.key)
      return {
        ...publicQuestion(question),
        selected: answer?.selected ?? [],
        answer: question.answer,
        explanation: question.explanation,
        isCorrect: answer?.isCorrect ?? false,
      }
    }),
  }
}
export type AttemptView = ReturnType<typeof serializeAttempt>

const attemptSummary = (a: Pick<QuizAttemptRecord, '_id' | 'quizSlug' | 'quizTitle' | 'status' | 'startedAt' | 'submittedAt' | 'score' | 'passed' | 'passingScore'>) => ({
  id: String(a._id),
  quizSlug: a.quizSlug,
  quizTitle: a.quizTitle,
  status: a.status,
  startedAt: a.startedAt.toISOString(),
  submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
  score: a.score ? { correct: a.score.correct ?? 0, total: a.score.total ?? 0, percent: a.score.percent ?? 0 } : null,
  passed: a.passed,
  passingScore: a.passingScore,
})
export type AttemptSummary = ReturnType<typeof attemptSummary>

/* ---------- Discovery ---------- */

export interface QuizFilters {
  q?: string
  path?: CareerPathSlug
  tech?: string
  topic?: string
  level?: QuizLevel
  kind?: QuizKind
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export async function listQuizzes(userId: Types.ObjectId, filters: QuizFilters) {
  const query: Record<string, unknown> = { status: 'published' }
  const terms = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  if (terms.length) query.$and = terms.map((term) => ({ searchText: { $regex: escapeRegex(term) } }))
  if (filters.path) query.careers = filters.path
  if (filters.tech) query.technologies = { $regex: `^${escapeRegex(filters.tech)}$`, $options: 'i' }
  if (filters.level) query.difficulty = filters.level
  if (filters.kind) query.kind = filters.kind
  if (filters.topic) {
    const [career, topicKey] = filters.topic.split('/')
    query.topics = { $elemMatch: { career, topicKey } }
  }
  const [docs, all, stats] = await Promise.all([
    QuizModel.find(query).sort({ order: 1, _id: 1 }).lean<QuizRecord[]>(),
    QuizModel.find({ status: 'published' }, { technologies: 1 }).lean(),
    quizStats(userId),
  ])
  const technologies = [...new Set(all.flatMap((q) => q.technologies))].sort((a, b) => a.localeCompare(b))
  return {
    quizzes: docs.map((q) => ({ ...serializeQuizSummary(q), progress: stats.get(q.slug) ?? null })),
    total: docs.length,
    facets: { technologies },
  }
}

export async function getPublishedQuiz(slug: string) {
  const quiz = await QuizModel.findOne({ slug, status: 'published' }).lean<QuizRecord>()
  if (!quiz) throw quizNotFound()
  return quiz
}

export async function getQuizDetail(userId: Types.ObjectId, slug: string) {
  const quiz = await getPublishedQuiz(slug)
  const stats = await quizStats(userId, [slug])
  return { quiz: serializeQuizDetail(quiz), progress: stats.get(slug) ?? null }
}

/* ---------- The learner's own results per quiz ---------- */

export interface QuizProgress {
  attempts: number
  best: number | null
  latest: { id: string; percent: number; passed: boolean; submittedAt: string } | null
  passed: boolean
  inProgressId: string | null
}

/** Attempt counts, best and latest scores per quiz for one user (only their own attempts). */
export async function quizStats(userId: Types.ObjectId, slugs?: string[]) {
  const match: Record<string, unknown> = { user: userId }
  if (slugs) match.quizSlug = { $in: slugs }
  const attempts = await QuizAttemptModel.find(match, { quizSlug: 1, status: 1, score: 1, passed: 1, submittedAt: 1 })
    .sort({ submittedAt: -1 })
    .lean()
  const stats = new Map<string, QuizProgress>()
  for (const a of attempts) {
    const entry = stats.get(a.quizSlug) ?? { attempts: 0, best: null, latest: null, passed: false, inProgressId: null }
    if (a.status === 'in-progress') entry.inProgressId = String(a._id)
    else {
      const percent = a.score?.percent ?? 0
      entry.attempts++
      entry.best = Math.max(entry.best ?? 0, percent)
      entry.passed ||= Boolean(a.passed)
      // Sorted newest first: the first submitted attempt seen is the latest.
      entry.latest ??= { id: String(a._id), percent, passed: Boolean(a.passed), submittedAt: (a.submittedAt as Date).toISOString() }
    }
    stats.set(a.quizSlug, entry)
  }
  return stats
}

/* ---------- Attempts: every query is scoped to the signed-in user. ---------- */

async function ownAttempt(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw attemptNotFound()
  const attempt = await QuizAttemptModel.findOne({ _id: id, user: userId }).lean<QuizAttemptRecord>()
  if (!attempt) throw attemptNotFound()
  return attempt
}

/** Starts an attempt, or resumes the unfinished one so an interrupted quiz is never lost. */
export async function startAttempt(userId: Types.ObjectId, slug: string) {
  const quiz = await getPublishedQuiz(slug)
  const existing = await QuizAttemptModel.findOne({ user: userId, quiz: quiz._id, status: 'in-progress' }).lean<QuizAttemptRecord>()
  if (existing) return { attempt: serializeAttempt(existing), resumed: true }
  try {
    const created = await QuizAttemptModel.create({
      user: userId,
      quiz: quiz._id,
      quizSlug: quiz.slug,
      quizTitle: quiz.title,
      technologies: quiz.technologies,
      passingScore: quiz.passingScore,
      questions: quiz.questions,
      answers: [],
      status: 'in-progress',
      startedAt: new Date(),
    })
    return { attempt: serializeAttempt(created.toObject() as QuizAttemptRecord), resumed: false }
  } catch (error) {
    // Two starts at once: the unique index lets one win; return that one.
    if ((error as { code?: number }).code === 11000) {
      const winner = await QuizAttemptModel.findOne({ user: userId, quiz: quiz._id, status: 'in-progress' }).lean<QuizAttemptRecord>()
      if (winner) return { attempt: serializeAttempt(winner), resumed: true }
    }
    throw error
  }
}

export interface AnswerInput {
  questionKey: string
  selected: string[]
}

/** Checks a full set of answers against the attempt's own questions. Unanswered questions are simply left out. */
function cleanAnswers(attempt: QuizAttemptRecord, answers: AnswerInput[]) {
  const questions = new Map(attempt.questions.map((q) => [q.key, q]))
  const fieldErrors: Record<string, string> = {}
  const seen = new Set<string>()
  const clean: AnswerInput[] = []
  for (const [i, answer] of answers.entries()) {
    const question = questions.get(answer.questionKey)
    if (!question) fieldErrors[`answers.${i}`] = 'That question is not part of this attempt.'
    else if (seen.has(answer.questionKey)) fieldErrors[`answers.${i}`] = 'That question was answered twice.'
    else {
      seen.add(answer.questionKey)
      const problem = checkSelection(question.type as QuestionType, answer.selected, question.options.map((o) => o.key))
      if (problem) fieldErrors[`answers.${i}`] = problem
      else if (answer.selected.length) clean.push({ questionKey: answer.questionKey, selected: answer.selected })
    }
  }
  if (Object.keys(fieldErrors).length) throw new AppError(400, 'VALIDATION_ERROR', 'Some answers could not be saved.', fieldErrors)
  return clean
}

/** Replaces the saved answers of an unfinished attempt (the client sends its whole answer sheet). */
export async function saveAnswers(userId: Types.ObjectId, id: string, answers: AnswerInput[]) {
  const attempt = await ownAttempt(userId, id)
  if (attempt.status !== 'in-progress') throw alreadySubmitted()
  const clean = cleanAnswers(attempt, answers)
  const result = await QuizAttemptModel.updateOne(
    { _id: attempt._id, user: userId, status: 'in-progress' },
    { $set: { answers: clean.map((a) => ({ ...a, isCorrect: null })) } },
  )
  if (result.matchedCount === 0) throw alreadySubmitted()
  return { saved: clean.length, savedAt: new Date().toISOString() }
}

/** Marks the attempt on the server against its own copy of the questions. Submitting twice is refused. */
export async function submitAttempt(userId: Types.ObjectId, id: string, answers?: AnswerInput[]) {
  const attempt = await ownAttempt(userId, id)
  if (attempt.status !== 'in-progress') throw alreadySubmitted()
  const sheet = answers ? cleanAnswers(attempt, answers) : attempt.answers.map((a) => ({ questionKey: a.questionKey, selected: a.selected }))
  const byKey = new Map(sheet.map((a) => [a.questionKey, a.selected]))
  const marked = attempt.questions.map((question) => {
    const selected = byKey.get(question.key) ?? []
    return { questionKey: question.key, selected, isCorrect: isCorrect(question.type as QuestionType, selected, question.answer) }
  })
  const { score, passed } = scoreOf(
    marked.map((m) => m.isCorrect),
    attempt.passingScore,
  )
  const submittedAt = new Date()
  const result = await QuizAttemptModel.updateOne(
    { _id: attempt._id, user: userId, status: 'in-progress' },
    { $set: { answers: marked, status: 'submitted', submittedAt, score, passed } },
  )
  if (result.matchedCount === 0) throw alreadySubmitted()
  return getAttemptReview(userId, id)
}

/** Discards an unfinished attempt (for starting over). Submitted attempts are permanent history. */
export async function discardAttempt(userId: Types.ObjectId, id: string) {
  const attempt = await ownAttempt(userId, id)
  if (attempt.status !== 'in-progress') throw alreadySubmitted()
  await QuizAttemptModel.deleteOne({ _id: attempt._id, user: userId, status: 'in-progress' })
}

/** One attempt with the learner's answers; after submission also answers, explanations and what to revise. */
export async function getAttemptReview(userId: Types.ObjectId, id: string) {
  const attempt = await ownAttempt(userId, id)
  const view = serializeAttempt(attempt)
  if (attempt.status !== 'submitted') return { attempt: view, attemptNumber: null, revision: [] }

  const earlier = await QuizAttemptModel.countDocuments({
    user: userId,
    quizSlug: attempt.quizSlug,
    status: 'submitted',
    submittedAt: { $lt: attempt.submittedAt },
  })
  // Topics the learner missed in this attempt, with the library's resources for each.
  const missed = new Map<string, { career: string; topicKey: string; title: string; missed: number }>()
  for (const question of view.questions)
    if (!question.isCorrect) {
      const key = `${question.topic.career}/${question.topic.topicKey}`
      const entry = missed.get(key) ?? { ...question.topic, missed: 0 }
      entry.missed++
      missed.set(key, entry)
    }
  const revision = await Promise.all(
    [...missed.values()].map(async (topic) => ({
      ...topic,
      resources: await resourcesForTopic(topic.career as CareerPathSlug, topic.topicKey, 3),
    })),
  )
  return { attempt: view, attemptNumber: earlier + 1, revision }
}

/** The learner's attempt history, newest first, numbered per quiz. */
export async function listAttempts(userId: Types.ObjectId, quizSlug?: string) {
  const match: Record<string, unknown> = { user: userId }
  if (quizSlug) match.quizSlug = quizSlug
  const docs = await QuizAttemptModel.find(match, { questions: 0, answers: 0 }).sort({ startedAt: 1 }).limit(1000).lean<QuizAttemptRecord[]>()
  const counters = new Map<string, number>()
  const numbered = docs.map((a) => {
    let number: number | null = null
    if (a.status === 'submitted') {
      number = (counters.get(a.quizSlug) ?? 0) + 1
      counters.set(a.quizSlug, number)
    }
    return { ...attemptSummary(a), attemptNumber: number }
  })
  const submitted = numbered.filter((a) => a.status === 'submitted').sort((a, b) => b.submittedAt!.localeCompare(a.submittedAt!))
  const inProgress = numbered.filter((a) => a.status === 'in-progress').reverse()
  return { attempts: submitted, inProgress }
}

/* ---------- Performance insights, built only from the learner's submitted answers ---------- */

export interface TopicPerformance {
  career: string
  topicKey: string
  title: string
  correct: number
  total: number
  percent: number
  quizzes: { slug: string; title: string }[]
}

const STRONG = 80
const WEAK = 60

/**
 * Topic results use the most recent attempt of each quiz, so improving on a
 * retake is reflected. Repeated mistakes look across every attempt.
 */
export async function performance(userId: Types.ObjectId) {
  const attempts = await QuizAttemptModel.find(
    { user: userId, status: 'submitted' },
    { quizSlug: 1, quizTitle: 1, technologies: 1, 'questions.key': 1, 'questions.prompt': 1, 'questions.topic': 1, answers: 1, score: 1, passed: 1, submittedAt: 1 },
  )
    .sort({ submittedAt: -1 })
    .limit(500)
    .lean()

  const latest = new Map<string, (typeof attempts)[number]>()
  const byQuiz = new Map<string, (typeof attempts)[number][]>()
  for (const a of attempts) {
    if (!latest.has(a.quizSlug)) latest.set(a.quizSlug, a)
    byQuiz.set(a.quizSlug, [...(byQuiz.get(a.quizSlug) ?? []), a])
  }

  const topics = new Map<string, TopicPerformance>()
  for (const a of latest.values()) {
    const correctOf = new Map(a.answers.map((x) => [x.questionKey, Boolean(x.isCorrect)]))
    for (const question of a.questions) {
      const key = `${question.topic.career}/${question.topic.topicKey}`
      const entry = topics.get(key) ?? { ...topicOut(question.topic), correct: 0, total: 0, percent: 0, quizzes: [] }
      entry.total++
      if (correctOf.get(question.key)) entry.correct++
      if (!entry.quizzes.some((q) => q.slug === a.quizSlug)) entry.quizzes.push({ slug: a.quizSlug, title: a.quizTitle })
      topics.set(key, entry)
    }
  }
  for (const t of topics.values()) t.percent = Math.round((t.correct / t.total) * 100)
  const allTopics = [...topics.values()]
  const strong = allTopics.filter((t) => t.total >= 2 && t.percent >= STRONG).sort((a, b) => b.percent - a.percent || b.total - a.total)
  const needsRevision = allTopics
    .filter((t) => t.percent < WEAK)
    .sort((a, b) => b.total - b.correct - (a.total - a.correct) || a.percent - b.percent)

  // Questions answered incorrectly in two or more attempts.
  const repeated: { quizSlug: string; quizTitle: string; questionKey: string; prompt: string; topic: ReturnType<typeof topicOut>; times: number; correctLatest: boolean }[] = []
  for (const [slug, list] of byQuiz) {
    const misses = new Map<string, number>()
    for (const a of list) for (const x of a.answers) if (x.isCorrect === false) misses.set(x.questionKey, (misses.get(x.questionKey) ?? 0) + 1)
    const newest = list[0]!
    for (const [questionKey, times] of misses)
      if (times >= 2) {
        const question = newest.questions.find((q) => q.key === questionKey) ?? list.flatMap((a) => a.questions).find((q) => q.key === questionKey)
        if (!question) continue
        const correctLatest = Boolean(newest.answers.find((x) => x.questionKey === questionKey)?.isCorrect)
        repeated.push({ quizSlug: slug, quizTitle: newest.quizTitle, questionKey, prompt: question.prompt, topic: topicOut(question.topic), times, correctLatest })
      }
  }
  repeated.sort((a, b) => Number(a.correctLatest) - Number(b.correctLatest) || b.times - a.times)

  // Per technology: the latest score of each quiz that covers it, and the change since the first attempt.
  const tech = new Map<string, { technology: string; quizzes: number; attempts: number; latestAverage: number; firstAverage: number }>()
  for (const [slug, a] of latest) {
    const list = byQuiz.get(slug)!
    const first = list[list.length - 1]!
    for (const technology of a.technologies) {
      const entry = tech.get(technology) ?? { technology, quizzes: 0, attempts: 0, latestAverage: 0, firstAverage: 0 }
      entry.quizzes++
      entry.attempts += list.length
      entry.latestAverage += a.score?.percent ?? 0
      entry.firstAverage += first.score?.percent ?? 0
      tech.set(technology, entry)
    }
  }
  const technologies = [...tech.values()]
    .map((t) => ({ ...t, latestAverage: Math.round(t.latestAverage / t.quizzes), firstAverage: Math.round(t.firstAverage / t.quizzes) }))
    .sort((a, b) => b.attempts - a.attempts || a.technology.localeCompare(b.technology))

  // Plain suggestions, each built from a specific result above.
  const suggestions: string[] = []
  if (strong[0] && needsRevision[0])
    suggestions.push(`You are doing well in ${strong[0].title}. Consider revising ${needsRevision[0].title} before moving forward.`)
  else if (needsRevision[0])
    suggestions.push(`Consider revising ${needsRevision[0].title}, then retake ${needsRevision[0].quizzes[0]!.title} to check your understanding.`)
  else if (strong[0]) suggestions.push(`You are doing well in ${strong[0].title}. A more advanced quiz on the same technology is a good next step.`)
  const stillMissed = repeated.filter((r) => !r.correctLatest)
  if (stillMissed[0])
    suggestions.push(`One question in ${stillMissed[0].quizTitle} has been missed ${stillMissed[0].times} times. Re-read its explanation and the ${stillMissed[0].topic.title} topic.`)
  for (const [slug, list] of byQuiz)
    if (list.length >= 2) {
      const first = list[list.length - 1]!.score?.percent ?? 0
      const last = list[0]!.score?.percent ?? 0
      if (last > first) {
        suggestions.push(`Your ${latest.get(slug)!.quizTitle} score rose from ${first}% to ${last}% across ${list.length} attempts.`)
        break
      }
    }

  return {
    attempts: attempts.length,
    quizzesTaken: latest.size,
    topics: allTopics.sort((a, b) => a.title.localeCompare(b.title)),
    strong: strong.slice(0, 6),
    needsRevision: needsRevision.slice(0, 8),
    repeatedMistakes: repeated.slice(0, 10),
    technologies,
    suggestions,
  }
}

/** Insights plus library resources for the topics most in need of revision. */
export async function insights(userId: Types.ObjectId) {
  const result = await performance(userId)
  const revisionResources = await Promise.all(
    result.needsRevision.slice(0, 3).map(async (t) => ({
      career: t.career,
      topicKey: t.topicKey,
      title: t.title,
      resources: await resourcesForTopic(t.career as CareerPathSlug, t.topicKey, 3),
    })),
  )
  return { ...result, revisionResources }
}

/* ---------- Roadmap and dashboard ---------- */

/** Quizzes for each topic and stage of one roadmap, with the learner's own results. */
export async function roadmapQuizzes(userId: Types.ObjectId, career: CareerPathSlug) {
  const docs = await QuizModel.find({ status: 'published', $or: [{ 'topics.career': career }, { 'stage.career': career }] })
    .sort({ order: 1 })
    .lean<QuizRecord[]>()
  const [stats, perf] = await Promise.all([quizStats(userId, docs.map((d) => d.slug)), performance(userId)])
  const topics: Record<string, { slug: string; title: string; questions: number }[]> = {}
  const stages: Record<string, { slug: string; title: string; questionCount: number; difficulty: string }[]> = {}
  for (const quiz of docs) {
    if (quiz.stage?.career === career)
      (stages[quiz.stage.stageKey] ??= []).push({ slug: quiz.slug, title: quiz.title, questionCount: quiz.questions.length, difficulty: quiz.difficulty })
    for (const topic of quiz.topics)
      if (topic.career === career) {
        const questions = quiz.questions.filter((q) => q.topic.career === career && q.topic.topicKey === topic.topicKey).length
        ;(topics[topic.topicKey] ??= []).push({ slug: quiz.slug, title: quiz.title, questions })
      }
  }
  const topicResults = Object.fromEntries(
    perf.topics.filter((t) => t.career === career).map((t) => [t.topicKey, { correct: t.correct, total: t.total, percent: t.percent }]),
  )
  return { topics, stages, progress: Object.fromEntries(stats), topicResults }
}

/** The dashboard's quiz panel: real counts only. */
export async function quizDashboard(userId: Types.ObjectId, careerPath: CareerPathSlug | null) {
  const [history, perf, stats] = await Promise.all([listAttempts(userId), performance(userId), quizStats(userId)])
  const recentTen = history.attempts.slice(0, 10)
  const best = recentTen.reduce<(typeof recentTen)[number] | null>((top, a) => (!top || (a.score?.percent ?? 0) > (top.score?.percent ?? 0) ? a : top), null)
  const recommendedQuery: Record<string, unknown> = { status: 'published', slug: { $nin: [...stats.keys()] } }
  if (careerPath) recommendedQuery.careers = careerPath
  const recommended = await QuizModel.find(recommendedQuery).sort({ order: 1 }).limit(3).lean<QuizRecord[]>()
  return {
    completed: [...stats.values()].filter((s) => s.attempts > 0).length,
    attempts: history.attempts.length,
    passed: [...stats.values()].filter((s) => s.passed).length,
    recent: history.attempts.slice(0, 3),
    inProgress: history.inProgress.slice(0, 3),
    bestRecent: best,
    needsRevision: perf.needsRevision.slice(0, 3).map(({ quizzes, ...t }) => ({ ...t, quiz: quizzes[0] ?? null })),
    recommended: recommended.map(serializeQuizSummary),
  }
}
