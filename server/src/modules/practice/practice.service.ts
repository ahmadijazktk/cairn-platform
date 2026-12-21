import { createHash } from 'node:crypto'
import { isValidObjectId, type Types } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import { AppError, validationError } from '../../lib/errors.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { CourseModel } from '../courses/course.model.js'
import { trackLearning } from '../learning/tracking.service.js'
import type { UserDocument } from '../users/user.model.js'
import { codeRunnerConfigured } from './codeRunner.js'
import { evaluate, type LearnerAnswer } from './practice.evaluate.js'
import { generateExercises, type GenerationTopic } from './practice.generate.js'
import {
  type Difficulty,
  type Exercise,
  type ExerciseFamily,
  type focuses,
  type PracticeAnswer,
  PracticeSessionModel,
  type PracticeSessionRecord,
  PracticeSetModel,
  type PracticeSetRecord,
} from './practice.models.js'
import { recordTopicResult } from './practice.stats.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'That practice item doesn’t exist, or it isn’t yours.')
const objectId = (id: string) => {
  if (!isValidObjectId(id)) throw notFound()
  return id
}

/* ---------- Generating a set ---------- */

export interface GenerateInput {
  manualTopics: string[]
  notes: string
  career: CareerPathSlug | null
  roadmapTopics: string[]
  lessons: Array<{ course: string; lesson: string }>
  count: number
  difficulty: Difficulty
  duration: number
  families: ExerciseFamily[]
  focus: (typeof focuses)[number]
}

const experienceLabels: Record<string, string> = {
  new: 'new to technology',
  beginner: 'beginner',
  intermediate: 'intermediate',
  experienced: 'experienced',
}

/** Turns the picked roadmap topics and lessons into names the AI and the learner can read. */
async function resolveTopics(input: GenerateInput) {
  const topics: Array<GenerationTopic & { kind: 'manual' | 'roadmap' | 'lesson'; career: string | null; ref: string | null }> = []
  let careerTitle: string | null = null
  if (input.career) {
    const career = await CareerPathModel.findOne({ slug: input.career }, { _id: 1, title: 1 }).lean()
    if (!career) throw validationError({ career: 'Choose a career path from the list.' })
    careerTitle = career.title
    if (input.roadmapTopics.length) {
      const roadmap = await RoadmapModel.findOne({ careerPath: career._id }, { 'stages.title': 1, 'stages.topics.key': 1, 'stages.topics.title': 1 }).lean()
      const found = new Map<string, { title: string; stage: string }>()
      for (const stage of roadmap?.stages ?? []) for (const t of stage.topics) found.set(t.key, { title: t.title, stage: stage.title })
      for (const key of input.roadmapTopics) {
        const t = found.get(key)
        if (!t) throw validationError({ roadmapTopics: 'One of the chosen topics is no longer on this roadmap. Refresh and choose again.' })
        topics.push({ label: t.title, where: t.stage, kind: 'roadmap', career: input.career, ref: key })
      }
    }
  } else if (input.roadmapTopics.length) throw validationError({ career: 'Choose the career path the topics belong to.' })

  if (input.lessons.length) {
    const courses = await CourseModel.find({ slug: { $in: [...new Set(input.lessons.map((l) => l.course))] } }, { slug: 1, title: 1, 'modules.lessons.key': 1, 'modules.lessons.title': 1 }).lean()
    for (const pick of input.lessons) {
      const course = courses.find((c) => c.slug === pick.course)
      const lesson = course?.modules.flatMap((m) => m.lessons).find((l) => l.key === pick.lesson)
      if (!course || !lesson) throw validationError({ lessons: 'One of the chosen lessons no longer exists. Refresh and choose again.' })
      topics.push({ label: lesson.title, where: course.title, kind: 'lesson', career: null, ref: `${course.slug}/${lesson.key}` })
    }
  }
  for (const label of input.manualTopics) topics.push({ label, where: null, kind: 'manual', career: null, ref: null })

  // The same topic picked twice (typed and chosen) is one topic.
  const unique = topics.filter((t, i) => topics.findIndex((u) => u.label.toLowerCase() === t.label.toLowerCase()) === i)
  if (!unique.length) throw validationError({ topics: 'Add at least one topic you have learned, or pick some from your roadmap or courses.' })
  return { topics: unique.slice(0, 25), careerTitle }
}

const REUSE_MINUTES = 30

export async function generateSet(user: UserDocument, input: GenerateInput) {
  const { topics, careerTitle } = await resolveTopics(input)
  const request = {
    topics: topics.map((t) => t.label.toLowerCase()).sort(),
    notes: input.notes.trim().toLowerCase(),
    career: input.career,
    count: input.count,
    difficulty: input.difficulty,
    families: [...input.families].sort(),
    focus: input.focus,
  }
  const requestHash = createHash('sha256').update(JSON.stringify(request)).digest('hex')

  // An identical request made moments ago returns that set instead of asking the AI again.
  const recent = await PracticeSetModel.findOne({ user: user._id, requestHash, createdAt: { $gte: new Date(Date.now() - REUSE_MINUTES * 60_000) } }, { _id: 1 }).lean()
  if (recent) return { setId: String(recent._id), reused: true }

  const generated = await generateExercises(user._id, {
    careerTitle,
    experience: user.profile.experienceLevel ? (experienceLabels[user.profile.experienceLevel] ?? null) : null,
    topics,
    notes: input.notes.trim(),
    count: input.count,
    difficulty: input.difficulty,
    families: input.families,
    focus: input.focus,
  })
  const title = generated.title || `${topics[0]!.label}${topics.length > 1 ? ` and ${topics.length - 1} more` : ''}`
  const set = await PracticeSetModel.create({
    user: user._id,
    title: title.slice(0, 100),
    career: input.career,
    origin: 'ai',
    topics: topics.map((t) => ({ label: t.label, kind: t.kind, career: t.career, ref: t.ref })),
    notes: input.notes.trim(),
    settings: { count: input.count, difficulty: input.difficulty, duration: input.duration, families: input.families, focus: input.focus },
    exercises: generated.exercises,
    discarded: generated.discarded,
    provider: generated.provider,
    model: generated.model,
    requestHash,
  })
  return { setId: String(set._id), reused: false }
}

/* ---------- Sets ---------- */

function setSummary(s: Pick<PracticeSetRecord, '_id' | 'title' | 'career' | 'origin' | 'topics' | 'settings' | 'exercises' | 'saved' | 'createdAt' | 'updatedAt' | 'discarded'>) {
  return {
    id: String(s._id),
    title: s.title,
    career: s.career ?? null,
    origin: s.origin,
    topics: s.topics.map((t) => ({ label: t.label, kind: t.kind })),
    settings: { count: s.settings.count, difficulty: s.settings.difficulty, duration: s.settings.duration, families: s.settings.families, focus: s.settings.focus },
    exerciseCount: s.exercises.length,
    discarded: s.discarded,
    saved: s.saved,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }
}

async function ownSet(userId: Types.ObjectId, id: string) {
  const set = await PracticeSetModel.findOne({ _id: objectId(id), user: userId }).lean<PracticeSetRecord>()
  if (!set) throw notFound()
  return set
}

export const SET_PAGE_SIZE = 12

export async function listSets(userId: Types.ObjectId, opts: { saved: boolean; page: number }) {
  const filter = { user: userId, ...(opts.saved ? { saved: true } : {}) }
  const [rows, total] = await Promise.all([
    PracticeSetModel.find(filter, { exercises: { type: 1 }, title: 1, career: 1, origin: 1, topics: 1, settings: 1, saved: 1, createdAt: 1, updatedAt: 1, discarded: 1 })
      .sort({ createdAt: -1 })
      .skip((opts.page - 1) * SET_PAGE_SIZE)
      .limit(SET_PAGE_SIZE)
      .lean<PracticeSetRecord[]>(),
    PracticeSetModel.countDocuments(filter),
  ])
  const sessions = await PracticeSessionModel.aggregate<{ _id: Types.ObjectId; runs: number; inProgress: number }>([
    { $match: { user: userId, set: { $in: rows.map((r) => r._id) } } },
    { $group: { _id: '$set', runs: { $sum: 1 }, inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in-progress'] }, 1, 0] } } } },
  ])
  return {
    items: rows.map((r) => {
      const s = sessions.find((x) => x._id.equals(r._id))
      return { ...setSummary(r), runs: s?.runs ?? 0, inProgress: (s?.inProgress ?? 0) > 0 }
    }),
    total,
    page: opts.page,
    pageSize: SET_PAGE_SIZE,
  }
}

/** A set's overview: what it covers, without any answers. */
export async function getSet(userId: Types.ObjectId, id: string) {
  const set = await ownSet(userId, id)
  const sessions = await PracticeSessionModel.find({ user: userId, set: set._id }, { status: 1, createdAt: 1, completedAt: 1, answers: { submittedAt: 1, result: { status: 1, score: 1 } } })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean<PracticeSessionRecord[]>()
  return {
    set: {
      ...setSummary(set),
      notes: set.notes,
      provider: set.provider,
      model: set.model,
      exercises: set.exercises.map((e) => ({ key: e.key, type: e.type, title: e.title, topics: e.topics, difficulty: e.difficulty, minutes: e.minutes, keyCheck: e.keyCheck })),
    },
    sessions: sessions.map((s) => ({ id: String(s._id), status: s.status, startedAt: s.createdAt.toISOString(), completedAt: s.completedAt?.toISOString() ?? null, ...scoreOf(s.answers) })),
  }
}

export async function updateSet(userId: Types.ObjectId, id: string, patch: { title?: string; saved?: boolean }) {
  const set = await PracticeSetModel.findOneAndUpdate({ _id: objectId(id), user: userId }, { $set: patch }, { returnDocument: 'after' }).lean<PracticeSetRecord>()
  if (!set) throw notFound()
  if (patch.title) await PracticeSessionModel.updateMany({ user: userId, set: set._id }, { $set: { setTitle: patch.title } })
  return setSummary(set)
}

/** Deletes the set and its sessions. Topic statistics already earned stay. */
export async function deleteSet(userId: Types.ObjectId, id: string) {
  const set = await ownSet(userId, id)
  await PracticeSessionModel.deleteMany({ user: userId, set: set._id })
  await PracticeSetModel.deleteOne({ _id: set._id, user: userId })
}

/* ---------- Sessions ---------- */

function scoreOf(answers: Array<Pick<PracticeAnswer, 'submittedAt' | 'result'>>) {
  const submitted = answers.filter((a) => a.submittedAt)
  const graded = submitted.filter((a) => a.result && a.result.status !== 'ungraded')
  const points = graded.reduce((sum, a) => sum + (a.result?.score ?? 0), 0)
  return {
    answered: submitted.length,
    graded: graded.length,
    correct: graded.filter((a) => a.result?.status === 'correct').length,
    scorePercent: graded.length ? Math.round((points / graded.length) * 100) : null,
  }
}

async function ownSession(userId: Types.ObjectId, id: string) {
  const session = await PracticeSessionModel.findOne({ _id: objectId(id), user: userId })
  if (!session) throw notFound()
  return session
}

/** A timed session whose time ran out is finished when it is next opened. */
async function expireIfDue(user: UserDocument, session: Awaited<ReturnType<typeof ownSession>>) {
  if (session.status === 'in-progress' && session.deadlineAt && session.deadlineAt.getTime() < Date.now()) await finish(user, session)
}

export async function startSession(userId: Types.ObjectId, setId: string, fresh: boolean) {
  const set = await ownSet(userId, setId)
  if (!fresh) {
    const open = await PracticeSessionModel.findOne({ user: userId, set: set._id, status: 'in-progress' }, { _id: 1, deadlineAt: 1 }).lean()
    if (open && !(open.deadlineAt && open.deadlineAt.getTime() < Date.now())) return { sessionId: String(open._id), resumed: true }
  }
  const duration = set.settings.duration ?? 0
  const session = await PracticeSessionModel.create({
    user: userId,
    set: set._id,
    setTitle: set.title,
    duration,
    deadlineAt: duration ? new Date(Date.now() + duration * 60_000) : null,
    answers: set.exercises.map((e) => ({ exerciseKey: e.key })),
  })
  return { sessionId: String(session._id), resumed: false }
}

/** What the learner may see of an exercise: answers and solutions only once earned. */
function visibleExercise(e: Exercise, a: PracticeAnswer | undefined, sessionDone: boolean) {
  const open = sessionDone || Boolean(a?.submittedAt) || Boolean(a?.solutionShown)
  return {
    key: e.key,
    type: e.type,
    title: e.title,
    prompt: e.prompt,
    instructions: e.instructions,
    language: e.language ?? null,
    starterCode: e.starterCode ?? null,
    options: e.options.map((o) => ({ key: o.key, text: o.text })),
    topics: e.topics,
    difficulty: e.difficulty,
    minutes: e.minutes,
    hintCount: e.hints.length,
    hints: e.hints.slice(0, open ? e.hints.length : (a?.hintsShown ?? 0)),
    tests: e.tests.map((t) => ({ call: t.call, expected: t.expected })),
    keyCheck: e.keyCheck,
    reveal: open
      ? { answer: e.answer, explanation: e.explanation, solution: e.solution, criteria: e.criteria }
      : null,
  }
}

function serializeAnswer(a: PracticeAnswer) {
  return {
    exerciseKey: a.exerciseKey,
    choices: a.choices,
    text: a.text,
    code: a.code,
    flagged: a.flagged,
    hintsShown: a.hintsShown,
    solutionShown: a.solutionShown,
    seconds: a.seconds,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    result: a.result
      ? { status: a.result.status, score: a.result.score ?? null, method: a.result.method, feedback: a.result.feedback, tests: a.result.tests ?? null, gradedAt: a.result.gradedAt?.toISOString() ?? null }
      : null,
  }
}

export async function getSession(user: UserDocument, id: string) {
  const session = await ownSession(user._id, id)
  await expireIfDue(user, session)
  const set = await PracticeSetModel.findOne({ _id: session.set, user: user._id }).lean<PracticeSetRecord>()
  if (!set) throw notFound()
  const done = session.status === 'completed'
  const answers = new Map(session.answers.map((a) => [a.exerciseKey, a]))
  return {
    session: {
      id: String(session._id),
      setId: String(set._id),
      title: session.setTitle,
      status: session.status,
      duration: session.duration,
      deadlineAt: session.deadlineAt?.toISOString() ?? null,
      startedAt: session.createdAt.toISOString(),
      completedAt: session.completedAt?.toISOString() ?? null,
      current: session.current,
      ...scoreOf(session.answers),
    },
    set: { career: set.career ?? null, difficulty: set.settings.difficulty, origin: set.origin, provider: set.provider, model: set.model },
    exercises: set.exercises.map((e) => visibleExercise(e, answers.get(e.key), done)),
    answers: session.answers.map(serializeAnswer),
    codeRunner: codeRunnerConfigured(),
  }
}

function answerOf(session: Awaited<ReturnType<typeof ownSession>>, key: string) {
  const answer = session.answers.find((a) => a.exerciseKey === key)
  if (!answer) throw notFound()
  return answer
}

const assertOpen = (session: Awaited<ReturnType<typeof ownSession>>) => {
  if (session.status !== 'in-progress') throw new AppError(409, 'SESSION_COMPLETED', 'This session is finished. Start the set again to practise it once more.')
}

export interface DraftInput {
  choices?: string[]
  text?: string
  code?: string
  flagged?: boolean
  seconds?: number
  current?: number
}

/** Saves work in progress (answers, flags, time, position) without marking anything. */
export async function saveDraft(user: UserDocument, id: string, key: string | null, draft: DraftInput) {
  const session = await ownSession(user._id, id)
  await expireIfDue(user, session)
  assertOpen(session)
  if (draft.current !== undefined) session.current = Math.min(Math.max(0, draft.current), session.answers.length - 1)
  if (key) {
    const a = answerOf(session, key)
    if (draft.flagged !== undefined) a.flagged = draft.flagged
    if (draft.seconds !== undefined) a.seconds = Math.min(a.seconds + Math.max(0, draft.seconds), 4 * 3600)
    if (!a.submittedAt) {
      if (draft.choices) a.choices = draft.choices
      if (draft.text !== undefined) a.text = draft.text
      if (draft.code !== undefined) a.code = draft.code
    }
  }
  await session.save()
  return { saved: true }
}

async function setFor(userId: Types.ObjectId, session: Awaited<ReturnType<typeof ownSession>>) {
  const set = await PracticeSetModel.findOne({ _id: session.set, user: userId }).lean<PracticeSetRecord>()
  if (!set) throw notFound()
  return set
}
const exerciseIn = (set: PracticeSetRecord, key: string) => {
  const e = set.exercises.find((x) => x.key === key)
  if (!e) throw notFound()
  return e
}

/** Progressive hints, stored with the set: showing one never calls the AI. */
export async function nextHint(user: UserDocument, id: string, key: string) {
  const session = await ownSession(user._id, id)
  assertOpen(session)
  const e = exerciseIn(await setFor(user._id, session), key)
  const a = answerOf(session, key)
  if (a.hintsShown >= e.hints.length) throw new AppError(409, 'NO_MORE_HINTS', 'You’ve seen every hint for this question.')
  a.hintsShown += 1
  await session.save()
  return { hints: e.hints.slice(0, a.hintsShown), hintCount: e.hints.length }
}

/** Shows the full solution on request. A question answered after this counts as not known, for review scheduling. */
export async function revealSolution(user: UserDocument, id: string, key: string) {
  const session = await ownSession(user._id, id)
  const set = await setFor(user._id, session)
  const e = exerciseIn(set, key)
  const a = answerOf(session, key)
  if (session.status === 'in-progress' && !a.submittedAt && !a.solutionShown) {
    a.solutionShown = true
    await session.save()
  }
  return visibleExercise(e, a, session.status === 'completed')
}

async function mark(user: UserDocument, career: string | null, e: Exercise, a: PracticeAnswer) {
  const result = await evaluate(user._id, e, { choices: a.choices, text: a.text, code: a.code } satisfies LearnerAnswer)
  a.result = { status: result.status, score: result.score, method: result.method, feedback: result.feedback, tests: result.tests as never, gradedAt: result.gradedAt }
  if (result.status !== 'ungraded') {
    // Looking at the solution first means the answer shows what was read, not what was known.
    const score = a.solutionShown ? 0 : (result.score ?? 0)
    await recordTopicResult(user._id, e, score, career)
  }
  return result
}

export async function submitAnswer(user: UserDocument, id: string, key: string, input: LearnerAnswer & { seconds?: number }) {
  const session = await ownSession(user._id, id)
  await expireIfDue(user, session)
  assertOpen(session)
  const set = await setFor(user._id, session)
  const e = exerciseIn(set, key)
  const a = answerOf(session, key)
  if (a.submittedAt) throw new AppError(409, 'ALREADY_SUBMITTED', 'This answer is already submitted.')

  const isChoice = e.type === 'single-choice' || e.type === 'multi-choice' || e.type === 'true-false'
  const choices = isChoice ? [...new Set(input.choices.map((c) => c.toLowerCase()))].filter((c) => e.options.some((o) => o.key === c)) : []
  if (isChoice && !choices.length) throw validationError({ answer: 'Choose an answer first.' })
  if (e.type !== 'single-choice' && e.type !== 'true-false' && e.type !== 'multi-choice') {
    const body = ['code', 'complete-code', 'debug'].includes(e.type) ? input.code : input.text
    if (!body.trim()) throw validationError({ answer: 'Write your answer first.' })
  }
  if ((e.type === 'single-choice' || e.type === 'true-false') && choices.length !== 1) throw validationError({ answer: 'Choose one answer.' })

  a.choices = choices
  a.text = input.text
  a.code = input.code
  a.seconds = Math.min(a.seconds + Math.max(0, input.seconds ?? 0), 4 * 3600)
  a.submittedAt = new Date()
  a.type = e.type
  a.difficulty = e.difficulty
  a.topics = e.topics
  const result = await mark(user, set.career ?? null, e, a)
  await session.save()
  return {
    answer: serializeAnswer(a),
    exercise: visibleExercise(e, a, false),
    problem: result.problem ?? null,
  }
}

/** Tries again to mark an answer that the AI could not mark at the time. */
export async function regrade(user: UserDocument, id: string, key: string) {
  const session = await ownSession(user._id, id)
  const set = await setFor(user._id, session)
  const e = exerciseIn(set, key)
  const a = answerOf(session, key)
  if (!a.submittedAt || a.result?.status !== 'ungraded') throw new AppError(409, 'NOT_UNGRADED', 'This answer is already marked.')
  const result = await mark(user, set.career ?? null, e, a)
  await session.save()
  return { answer: serializeAnswer(a), exercise: visibleExercise(e, a, session.status === 'completed'), problem: result.problem ?? null }
}

async function finish(user: UserDocument, session: Awaited<ReturnType<typeof ownSession>>) {
  if (session.status === 'completed') return
  session.status = 'completed'
  session.completedAt = session.deadlineAt && session.deadlineAt.getTime() < Date.now() ? session.deadlineAt : new Date()
  await session.save()
  // A finished session with at least one answer counts as learning (once: keyed by session).
  if (session.answers.some((a) => a.submittedAt)) await trackLearning(user)
}

export async function finishSession(user: UserDocument, id: string) {
  const session = await ownSession(user._id, id)
  await finish(user, session)
  return getSession(user, id)
}

export const SESSION_PAGE_SIZE = 15

export async function listSessions(userId: Types.ObjectId, opts: { status: 'in-progress' | 'completed' | 'all'; page: number }) {
  const filter = { user: userId, ...(opts.status === 'all' ? {} : { status: opts.status }) }
  const [rows, total] = await Promise.all([
    PracticeSessionModel.find(filter, { set: 1, setTitle: 1, status: 1, duration: 1, deadlineAt: 1, completedAt: 1, createdAt: 1, updatedAt: 1, current: 1, answers: { submittedAt: 1, result: { status: 1, score: 1 } } })
      .sort({ updatedAt: -1 })
      .skip((opts.page - 1) * SESSION_PAGE_SIZE)
      .limit(SESSION_PAGE_SIZE)
      .lean<PracticeSessionRecord[]>(),
    PracticeSessionModel.countDocuments(filter),
  ])
  return {
    items: rows.map((s) => ({
      id: String(s._id),
      setId: String(s.set),
      title: s.setTitle,
      status: s.status,
      duration: s.duration,
      deadlineAt: s.deadlineAt?.toISOString() ?? null,
      expired: s.status === 'in-progress' && Boolean(s.deadlineAt && s.deadlineAt.getTime() < Date.now()),
      startedAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
      completedAt: s.completedAt?.toISOString() ?? null,
      total: s.answers.length,
      ...scoreOf(s.answers),
    })),
    total,
    page: opts.page,
    pageSize: SESSION_PAGE_SIZE,
  }
}

