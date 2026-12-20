/**
 * Quiz management. Seeded quizzes become admin-managed once edited here, so
 * the content sync stops overwriting them. Every attempt keeps its own copy of
 * the questions it was given, so editing or removing a question never changes
 * a past result.
 */
import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { questionTypes, quizKinds, quizLevels } from '../../content/quizzes/types.js'
import { AppError, validationError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { requirePermission } from '../../middleware/auth.js'
import { QuizModel, type QuizRecord } from '../quizzes/quiz.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { publicationStatuses } from '../resources/resource.model.js'
import { keySchema } from '../resources/resources.schemas.js'
import { auditContentChanges } from './auditContent.js'
import { isAuthored, roadmapIndex } from './topics.js'

export const quizzesAdminRouter = Router()
quizzesAdminRouter.use(requirePermission('content.manage'), auditContentChanges)

const quizNotFound = () => new AppError(404, 'QUIZ_NOT_FOUND', 'That quiz could not be found.')
const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const ref = z.object({ career: z.enum(careerPathSlugs), topicKey: keySchema }).strict()

const questionSchema = z
  .object({
    key: keySchema,
    type: z.enum(questionTypes),
    prompt: text(5, 600),
    code: z.object({ language: text(1, 30), source: text(1, 3000) }).strict().nullable().default(null),
    options: z.array(z.object({ key: keySchema, text: text(1, 300) }).strict()).min(2).max(6),
    answer: z.array(keySchema).min(1).max(6),
    explanation: text(10, 1200),
    difficulty: z.enum(quizLevels),
    topic: ref,
  })
  .strict()

const quizFields = {
  title: text(3, 160),
  description: text(10, 600),
  kind: z.enum(quizKinds),
  careers: z.array(z.enum(careerPathSlugs)).max(13),
  technologies: z.array(text(1, 60)).max(20),
  stage: z.object({ career: z.enum(careerPathSlugs), stageKey: keySchema }).strict().nullable(),
  difficulty: z.enum(quizLevels),
  minutes: z.number().int().min(1).max(120),
  passingScore: z.number().int().min(1).max(100),
  instructions: z.array(text(1, 300)).max(10),
  questions: z.array(questionSchema).max(60),
  status: z.enum(publicationStatuses),
}
const createSchema = z
  .object({ ...quizFields, slug: keySchema, stage: quizFields.stage.default(null), instructions: quizFields.instructions.default([]), status: quizFields.status.default('draft') })
  .strict()
const patchSchema = z
  .object(quizFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' })

type QuestionInput = z.infer<typeof questionSchema>

/** Checks question structure and roadmap links, and returns the stored shape with topic and stage titles. */
async function prepare(input: { questions?: QuestionInput[]; stage?: { career: string; stageKey: string } | null }) {
  const index = await roadmapIndex()
  const out: Record<string, unknown> = {}
  if (input.questions) {
    const problems: string[] = []
    const keys = input.questions.map((q) => q.key)
    if (new Set(keys).size !== keys.length) problems.push('Question keys must be unique.')
    for (const q of input.questions) {
      const at = (m: string) => problems.push(`Question "${q.key}": ${m}`)
      const optionKeys = q.options.map((o) => o.key)
      if (new Set(optionKeys).size !== optionKeys.length) at('option keys must be unique.')
      if (q.answer.some((a) => !optionKeys.includes(a))) at('every answer must be one of its options.')
      if (new Set(q.answer).size !== q.answer.length) at('an answer is listed twice.')
      if ((q.type === 'single' || q.type === 'true-false') && q.answer.length !== 1) at('needs exactly one correct option.')
      if (q.type === 'true-false' && q.options.length !== 2) at('a true/false question has exactly two options.')
      if (q.type === 'multiple' && q.answer.length === q.options.length) at('at least one option should be wrong.')
      if (!index.topics.has(`${q.topic.career}/${q.topic.topicKey}`)) at(`unknown roadmap topic ${q.topic.career}/${q.topic.topicKey}.`)
    }
    if (problems.length) throw validationError({ questions: problems.join(' ') }, 'Some questions need fixing.')
    const withTitle = (t: { career: string; topicKey: string }) => ({ ...t, title: index.topics.get(`${t.career}/${t.topicKey}`)!.title })
    out.questions = input.questions.map((q) => ({ ...q, topic: withTitle(q.topic) }))
    const distinct = new Map(input.questions.map((q) => [`${q.topic.career}/${q.topic.topicKey}`, q.topic]))
    out.topics = [...distinct.values()].map(withTitle)
  }
  if (input.stage !== undefined) {
    if (input.stage) {
      const title = index.stages.get(`${input.stage.career}/${input.stage.stageKey}`)
      if (!title) throw validationError({ stage: 'That roadmap stage does not exist.' })
      out.stage = { ...input.stage, title }
    } else out.stage = null
  }
  return out
}

function serialize(q: QuizRecord) {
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
    instructions: q.instructions,
    questions: q.questions.map((x) => ({
      key: x.key,
      type: x.type,
      prompt: x.prompt,
      code: x.code ? { language: x.code.language, source: x.code.source } : null,
      options: x.options.map((o) => ({ key: o.key, text: o.text })),
      answer: x.answer,
      explanation: x.explanation,
      difficulty: x.difficulty,
      topic: { career: x.topic.career, topicKey: x.topic.topicKey, title: x.topic.title },
    })),
    questionCount: q.questions.length,
    status: q.status,
    managedBy: q.managedBy,
    updatedAt: q.updatedAt.toISOString(),
  }
}

const searchTextOf = (q: Pick<QuizRecord, 'title' | 'description' | 'technologies' | 'topics'>) =>
  [q.title, q.description, ...q.technologies, ...q.topics.map((t) => t.title)].join(' ').toLowerCase()

async function find(req: Request) {
  const slug = keySchema.safeParse(req.params.slug)
  if (!slug.success) throw quizNotFound()
  const quiz = await QuizModel.findOne({ slug: slug.data })
  if (!quiz) throw quizNotFound()
  return quiz
}

const escapeRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

quizzesAdminRouter.get('/', async (req: Request, res: Response) => {
  const { status, q, page, pageSize } = parse(
    z.object({
      status: z.enum(publicationStatuses).optional(),
      q: z.string().trim().max(100).optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
    }),
    req.query,
  )
  const match: Record<string, unknown> = {}
  if (status) match.status = status
  if (q) match.searchText = { $regex: escapeRegex(q.toLowerCase()) }
  const [items, total, attempts] = await Promise.all([
    QuizModel.find(match, { questions: 0 }).sort({ order: 1, _id: 1 }).skip((page - 1) * pageSize).limit(pageSize).lean<QuizRecord[]>(),
    QuizModel.countDocuments(match),
    QuizAttemptModel.aggregate<{ _id: string; n: number }>([{ $match: { submittedAt: { $ne: null } } }, { $group: { _id: '$quizSlug', n: { $sum: 1 } } }]),
  ])
  const counts = await QuizModel.aggregate<{ _id: string; n: number }>([{ $match: { slug: { $in: items.map((i) => i.slug) } } }, { $project: { _id: '$slug', n: { $size: '$questions' } } }])
  const questionCount = new Map(counts.map((c) => [c._id, c.n]))
  const attemptCount = new Map(attempts.map((a) => [a._id, a.n]))
  res.json({
    items: items.map((i) => ({
      slug: i.slug,
      title: i.title,
      kind: i.kind,
      careers: i.careers,
      difficulty: i.difficulty,
      status: i.status,
      managedBy: i.managedBy,
      questionCount: questionCount.get(i.slug) ?? 0,
      attempts: attemptCount.get(i.slug) ?? 0,
      updatedAt: i.updatedAt.toISOString(),
    })),
    total,
    page,
    pageSize,
  })
})

quizzesAdminRouter.get('/:slug', async (req: Request, res: Response) => {
  const quiz = await find(req)
  res.json({ quiz: serialize(quiz.toObject() as QuizRecord) })
})

quizzesAdminRouter.post('/', async (req: Request, res: Response) => {
  const input = parse(createSchema, req.body)
  if (await QuizModel.exists({ slug: input.slug })) throw new AppError(409, 'CONFLICT', 'A quiz with that slug already exists.')
  if (input.status === 'published' && input.questions.length === 0) throw validationError({ questions: 'Add questions before publishing.' })
  const prepared = await prepare(input)
  const doc = { ...input, ...prepared, managedBy: 'admin' as const, contentHash: null }
  const quiz = new QuizModel({ ...doc, searchText: searchTextOf(doc as unknown as QuizRecord) })
  await quiz.save()
  res.status(201).json({ quiz: serialize(quiz.toObject() as QuizRecord) })
})

quizzesAdminRouter.patch('/:slug', async (req: Request, res: Response) => {
  const patch = parse(patchSchema, req.body)
  const quiz = await find(req)
  const prepared = await prepare(patch)
  quiz.set({ ...patch, ...prepared, managedBy: 'admin' })
  if (quiz.status === 'published' && quiz.questions.length === 0) throw validationError({ questions: 'A published quiz needs questions.' })
  quiz.set('searchText', searchTextOf(quiz.toObject() as QuizRecord))
  await quiz.save()
  res.json({ quiz: serialize(quiz.toObject() as QuizRecord) })
})

quizzesAdminRouter.put('/:slug/status', async (req: Request, res: Response) => {
  const { status } = parse(z.object({ status: z.enum(publicationStatuses) }).strict(), req.body)
  const quiz = await find(req)
  if (status === 'published' && quiz.questions.length === 0) throw validationError({ status: 'Add questions before publishing.' })
  quiz.set({ status, managedBy: 'admin' })
  await quiz.save()
  res.json({ quiz: serialize(quiz.toObject() as QuizRecord) })
})

/** Seeded quizzes and quizzes with attempts are archived, so learners keep their results; others are deleted. */
quizzesAdminRouter.delete('/:slug', async (req: Request, res: Response) => {
  const quiz = await find(req)
  if (quiz.managedBy === 'seed' || isAuthored('quiz', quiz.slug) || (await QuizAttemptModel.exists({ quiz: quiz._id }))) {
    quiz.set({ status: 'archived', managedBy: 'admin' })
    await quiz.save()
    res.json({ deleted: false, archived: true })
    return
  }
  await quiz.deleteOne()
  res.json({ deleted: true, archived: false })
})
