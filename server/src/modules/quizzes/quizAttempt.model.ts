import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { questionSchema } from './quiz.model.js'

export const attemptStatuses = ['in-progress', 'submitted'] as const

/**
 * One attempt at one quiz by one user. Every attempt is its own document and
 * is never overwritten by a retake.
 *
 * `questions` is a copy of the quiz's questions (with answers and
 * explanations) taken when the attempt starts: the learner is graded on
 * exactly what they were shown, and their review stays accurate after the
 * quiz is edited, a question is removed or the quiz is archived.
 */
const answerSchema = new Schema(
  {
    questionKey: { type: String, required: true },
    selected: { type: [String], default: [] },
    /** Set by the server when the attempt is submitted. */
    isCorrect: { type: Boolean, default: null },
  },
  { _id: false },
)

const attemptSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quiz: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
    quizSlug: { type: String, required: true },
    quizTitle: { type: String, required: true },
    technologies: { type: [String], default: [] },
    passingScore: { type: Number, required: true },
    questions: { type: [questionSchema], default: [] },
    answers: { type: [answerSchema], default: [] },
    status: { type: String, enum: attemptStatuses, default: 'in-progress' },
    startedAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    score: {
      type: new Schema({ correct: Number, total: Number, percent: Number }, { _id: false }),
      default: null,
    },
    passed: { type: Boolean, default: null },
  },
  { timestamps: true },
)

attemptSchema.index({ user: 1, submittedAt: -1 })
attemptSchema.index({ user: 1, quizSlug: 1, submittedAt: -1 })
// At most one unfinished attempt per quiz per user: starting again resumes it.
attemptSchema.index({ user: 1, quiz: 1 }, { unique: true, partialFilterExpression: { status: 'in-progress' } })

export type QuizAttempt = InferSchemaType<typeof attemptSchema>
export type QuizAttemptRecord = QuizAttempt & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const QuizAttemptModel = model('QuizAttempt', attemptSchema)
