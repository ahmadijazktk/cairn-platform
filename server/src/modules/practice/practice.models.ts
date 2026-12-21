import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

/**
 * Exercise formats. Each belongs to one of the families a learner picks when
 * generating, and is marked either automatically (an answer key) or by an
 * AI review against written criteria.
 */
export const exerciseTypes = [
  'single-choice',
  'multi-choice',
  'true-false',
  'short-answer',
  'explain',
  'code',
  'complete-code',
  'predict-output',
  'debug',
  'scenario',
  'interview',
  'mini-challenge',
] as const
export type ExerciseType = (typeof exerciseTypes)[number]

export const exerciseFamilies = {
  conceptual: ['single-choice', 'multi-choice', 'true-false', 'short-answer', 'explain'],
  coding: ['code', 'complete-code', 'predict-output'],
  debugging: ['debug'],
  scenario: ['scenario'],
  interview: ['interview'],
  challenge: ['mini-challenge'],
} as const satisfies Record<string, readonly ExerciseType[]>
export type ExerciseFamily = keyof typeof exerciseFamilies
export const familyNames = Object.keys(exerciseFamilies) as ExerciseFamily[]

/** Marked by comparing with the answer key: no AI call. */
export const autoMarked = new Set<ExerciseType>(['single-choice', 'multi-choice', 'true-false', 'predict-output'])
/** Answers that are code, shown in the code editor. */
export const codeAnswers = new Set<ExerciseType>(['code', 'complete-code', 'debug'])

export const difficulties = ['beginner', 'intermediate', 'advanced'] as const
export type Difficulty = (typeof difficulties)[number]
export const focuses = ['understanding', 'application', 'debugging', 'problem-solving', 'interview'] as const
export const questionCounts = [5, 10, 15, 20] as const
export const durations = [0, 15, 30, 60] as const

const optionSchema = new Schema({ key: { type: String, required: true }, text: { type: String, required: true } }, { _id: false })
const testSchema = new Schema({ call: { type: String, required: true }, expected: { type: String, required: true } }, { _id: false })

const exerciseSchema = new Schema(
  {
    key: { type: String, required: true },
    type: { type: String, enum: exerciseTypes, required: true },
    title: { type: String, required: true },
    prompt: { type: String, required: true },
    instructions: { type: String, default: '' },
    language: { type: String, default: null },
    starterCode: { type: String, default: null },
    options: { type: [optionSchema], default: [] },
    /** Option keys, "true"/"false", or the expected output. Empty for reviewed types. */
    answer: { type: [String], default: [] },
    /** What a good answer must contain, for AI-reviewed types. */
    criteria: { type: [String], default: [] },
    /** Function calls and expected results, run only when a code sandbox is configured. */
    tests: { type: [testSchema], default: [] },
    hints: { type: [String], default: [] },
    explanation: { type: String, required: true },
    solution: { type: String, default: '' },
    topics: { type: [String], default: [] },
    difficulty: { type: String, enum: difficulties, required: true },
    minutes: { type: Number, default: 3 },
    /**
     * How the answer key was checked: "independent" when a second, blind AI
     * pass reached the same answer, "executed" when the code was run in the
     * sandbox, "unchecked" otherwise. Reviewed types have no key to check.
     */
    keyCheck: { type: String, enum: ['independent', 'executed', 'unchecked', 'none'], default: 'none' },
  },
  { _id: false },
)

const sourceTopicSchema = new Schema(
  {
    label: { type: String, required: true },
    kind: { type: String, enum: ['manual', 'roadmap', 'lesson', 'review'], required: true },
    career: { type: String, default: null },
    ref: { type: String, default: null },
  },
  { _id: false },
)

const practiceSetSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 100 },
    career: { type: String, enum: [...careerPathSlugs, null], default: null },
    /** "ai": generated; "review": rebuilt from the learner's own missed questions, no AI. */
    origin: { type: String, enum: ['ai', 'review'], default: 'ai' },
    topics: { type: [sourceTopicSchema], default: [] },
    notes: { type: String, default: '' },
    settings: {
      type: new Schema(
        {
          count: { type: Number, required: true },
          difficulty: { type: String, enum: difficulties, required: true },
          duration: { type: Number, default: 0 },
          families: { type: [String], default: [] },
          focus: { type: String, enum: focuses, default: 'understanding' },
        },
        { _id: false },
      ),
      required: true,
    },
    exercises: { type: [exerciseSchema], default: [] },
    /** Exercises the AI wrote that failed validation or the answer check, and were left out. */
    discarded: { type: Number, default: 0 },
    saved: { type: Boolean, default: false },
    provider: { type: String, default: null },
    model: { type: String, default: null },
    /** Same request within minutes returns the same set instead of spending quota again. */
    requestHash: { type: String, default: null },
  },
  { timestamps: true },
)
practiceSetSchema.index({ user: 1, createdAt: -1 })
practiceSetSchema.index({ user: 1, saved: 1, updatedAt: -1 })
practiceSetSchema.index({ user: 1, requestHash: 1, createdAt: -1 })

export type PracticeSet = InferSchemaType<typeof practiceSetSchema>
export type PracticeSetRecord = PracticeSet & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export type Exercise = PracticeSet['exercises'][number]
export const PracticeSetModel = model('PracticeSet', practiceSetSchema)

const feedbackSchema = new Schema(
  {
    summary: { type: String, default: '' },
    didWell: { type: [String], default: [] },
    missing: { type: [String], default: [] },
    why: { type: String, default: '' },
    betterApproach: { type: String, default: '' },
    revise: { type: [String], default: [] },
  },
  { _id: false },
)

const resultSchema = new Schema(
  {
    /** "ungraded": saved, but could not be marked yet (the AI was unavailable). */
    status: { type: String, enum: ['correct', 'partial', 'incorrect', 'ungraded'], required: true },
    score: { type: Number, default: null },
    /** auto: answer key; ai-review: an AI read it against the criteria; execution: tests were run in the sandbox. */
    method: { type: String, enum: ['auto', 'ai-review', 'execution'], required: true },
    feedback: { type: feedbackSchema, default: () => ({}) },
    tests: {
      type: new Schema(
        {
          passed: Number,
          total: Number,
          results: [new Schema({ call: String, expected: String, actual: String, passed: Boolean, error: String }, { _id: false })],
        },
        { _id: false },
      ),
      default: null,
    },
    gradedAt: { type: Date, default: null },
  },
  { _id: false },
)

const answerSchema = new Schema(
  {
    exerciseKey: { type: String, required: true },
    choices: { type: [String], default: [] },
    text: { type: String, default: '' },
    code: { type: String, default: '' },
    flagged: { type: Boolean, default: false },
    hintsShown: { type: Number, default: 0 },
    solutionShown: { type: Boolean, default: false },
    /** Seconds spent on the question, as reported by the browser (capped). */
    seconds: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
    result: { type: resultSchema, default: null },
    /** A copy of the exercise's type, difficulty and topics when submitted, for analytics. */
    type: { type: String, default: null },
    difficulty: { type: String, default: null },
    topics: { type: [String], default: [] },
  },
  { _id: false },
)

const practiceSessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    set: { type: Schema.Types.ObjectId, ref: 'PracticeSet', required: true },
    setTitle: { type: String, required: true },
    status: { type: String, enum: ['in-progress', 'completed'], default: 'in-progress' },
    duration: { type: Number, default: 0 },
    deadlineAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    current: { type: Number, default: 0 },
    answers: { type: [answerSchema], default: [] },
    /** Recorded once into topic statistics; a session never counts twice. */
    statsRecorded: { type: Boolean, default: false },
  },
  { timestamps: true },
)
practiceSessionSchema.index({ user: 1, status: 1, updatedAt: -1 })
practiceSessionSchema.index({ user: 1, completedAt: -1 })
practiceSessionSchema.index({ set: 1 })

export type PracticeSession = InferSchemaType<typeof practiceSessionSchema>
export type PracticeSessionRecord = PracticeSession & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export type PracticeAnswer = PracticeSession['answers'][number]
export const PracticeSessionModel = model('PracticeSession', practiceSessionSchema)

/**
 * How a learner is doing on one topic, from their marked answers. Drives the
 * review schedule (a simple Leitner box: right answers push the next review
 * further out, wrong ones bring it back to tomorrow). Never a mastery claim.
 */
const topicStatSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Lower-cased topic label: the same topic from different sets is one row. */
    topic: { type: String, required: true, maxlength: 80 },
    label: { type: String, required: true, maxlength: 80 },
    career: { type: String, default: null },
    attempts: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    partial: { type: Number, default: 0 },
    /** The last ten scores (0, 0.5 or 1), newest last. */
    recent: { type: [Number], default: [] },
    byDifficulty: {
      beginner: { attempts: { type: Number, default: 0 }, score: { type: Number, default: 0 } },
      intermediate: { attempts: { type: Number, default: 0 }, score: { type: Number, default: 0 } },
      advanced: { attempts: { type: Number, default: 0 }, score: { type: Number, default: 0 } },
    },
    box: { type: Number, default: 1 },
    dueAt: { type: Date, default: null },
    lastAt: { type: Date, default: null },
  },
  { timestamps: true },
)
topicStatSchema.index({ user: 1, topic: 1 }, { unique: true })
topicStatSchema.index({ user: 1, dueAt: 1 })

export type TopicStat = InferSchemaType<typeof topicStatSchema>
export const PracticeTopicStatModel = model('PracticeTopicStat', topicStatSchema)
