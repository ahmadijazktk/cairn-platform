import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'
import { questionTypes, quizKinds, quizLevels } from '../../content/quizzes/types.js'
import { publicationStatuses } from '../resources/resource.model.js'

/**
 * A quiz and its questions. Questions are embedded with stable keys: they are
 * always read with their quiz, and attempts keep their own copy of every
 * question they were given (see quizAttempt.model.ts), so editing or removing
 * a question never changes a past result.
 */
const keyRule = { type: String, required: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 100 }

/** A roadmap topic, with its title copied in so reviews read well even if the roadmap changes. */
export const quizTopicSchema = new Schema(
  {
    career: { type: String, required: true, enum: careerPathSlugs },
    topicKey: { type: String, required: true },
    title: { type: String, required: true },
  },
  { _id: false },
)

export const questionSchema = new Schema(
  {
    key: keyRule,
    type: { type: String, required: true, enum: questionTypes },
    prompt: { type: String, required: true, maxlength: 600 },
    code: {
      type: new Schema({ language: { type: String, required: true }, source: { type: String, required: true, maxlength: 3000 } }, { _id: false }),
      default: null,
    },
    options: {
      type: [new Schema({ key: { type: String, required: true }, text: { type: String, required: true, maxlength: 300 } }, { _id: false })],
      validate: (value: unknown[]) => value.length >= 2 && value.length <= 6,
    },
    /** Correct option keys. Never sent to a learner before they submit. */
    answer: { type: [String], required: true },
    explanation: { type: String, required: true, maxlength: 1200 },
    difficulty: { type: String, required: true, enum: quizLevels },
    topic: { type: quizTopicSchema, required: true },
  },
  { _id: false },
)

const quizSchema = new Schema(
  {
    slug: keyRule,
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    kind: { type: String, required: true, enum: quizKinds },
    careers: { type: [String], enum: careerPathSlugs, default: [] },
    technologies: { type: [String], default: [] },
    stage: {
      type: new Schema(
        { career: { type: String, required: true, enum: careerPathSlugs }, stageKey: { type: String, required: true }, title: { type: String, required: true } },
        { _id: false },
      ),
      default: null,
    },
    difficulty: { type: String, required: true, enum: quizLevels },
    minutes: { type: Number, required: true, min: 1, max: 120 },
    passingScore: { type: Number, required: true, min: 1, max: 100 },
    instructions: { type: [String], default: [] },
    questions: { type: [questionSchema], default: [] },
    /** Distinct topics the questions cover, for finding quizzes from the roadmap. */
    topics: { type: [quizTopicSchema], default: [] },
    status: { type: String, enum: publicationStatuses, default: 'draft' },
    managedBy: { type: String, enum: ['seed', 'admin'], required: true },
    contentHash: { type: String, default: null },
    order: { type: Number, default: 100_000 },
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
)

quizSchema.index({ slug: 1 }, { unique: true })
quizSchema.index({ status: 1, order: 1 })
quizSchema.index({ status: 1, careers: 1 })
quizSchema.index({ 'topics.career': 1, 'topics.topicKey': 1 })
quizSchema.index({ 'stage.career': 1, 'stage.stageKey': 1 })

export type Quiz = InferSchemaType<typeof quizSchema>
export type QuizRecord = Quiz & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export type QuestionRecord = QuizRecord['questions'][number]
export const QuizModel = model('Quiz', quizSchema)
