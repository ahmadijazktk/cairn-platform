import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

/**
 * A learner's answers to the career discovery questionnaire. One draft at a
 * time per user; submitted assessments are kept as history.
 */
const assessmentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    questionnaireVersion: { type: Number, required: true },
    status: { type: String, enum: ['draft', 'submitted'], default: 'draft' },
    /** questionKey → option value(s) or text; validated against the questionnaire on every save. */
    answers: { type: Schema.Types.Mixed, default: {} },
    step: { type: Number, default: 0, min: 0 },
    submittedAt: { type: Date, default: null },
    result: { type: Schema.Types.ObjectId, ref: 'CareerAssessmentResult', default: null },
  },
  { timestamps: true, minimize: false },
)
assessmentSchema.index({ user: 1, createdAt: -1 })
assessmentSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: 'draft' } })

export type AssessmentRecord = InferSchemaType<typeof assessmentSchema> & { _id: Types.ObjectId }
export const CareerAssessmentModel = model('CareerAssessment', assessmentSchema)

const career = { type: String, enum: careerPathSlugs, required: true }
const band = { type: String, enum: ['strong', 'good', 'possible'], required: true }
const strings = { type: [String], default: [] }

/**
 * What the learner was told, frozen at the time: titles, reasons and next
 * steps are copied in so old results read the same after content changes.
 */
const resultSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assessment: { type: Schema.Types.ObjectId, ref: 'CareerAssessment', required: true, unique: true },
    questionnaireVersion: { type: Number, required: true },
    engineVersion: { type: Number, required: true },
    /** "ai": reasons written by the AI provider from the shortlist; "rules": written by CAIRN's own rules. */
    source: { type: String, enum: ['ai', 'rules'], required: true },
    /** Why the AI was or wasn't used. */
    aiStatus: { type: String, enum: ['used', 'not-configured', 'limit', 'error', 'invalid'], required: true },
    provider: { type: String, default: null },
    model: { type: String, default: null },
    summary: { type: String, required: true },
    answerSummary: [{ _id: false, question: String, answer: String }],
    primary: {
      type: new Schema(
        {
      career,
      title: { type: String, required: true },
      band,
      why: { type: String, required: true },
      matchingInterests: strings,
      existingSkills: strings,
      skillsToDevelop: strings,
      challenges: strings,
      startingPoint: { type: String, required: true },
        },
        { _id: false },
      ),
      required: true,
    },
    alternatives: [
      {
        _id: false,
        career,
        title: { type: String, required: true },
        band,
        why: { type: String, required: true },
        difference: { type: String, default: '' },
        sharedStrengths: strings,
        startTopic: { topicKey: String, title: String },
      },
    ],
    nextSteps: {
      technologies: strings,
      topics: [{ _id: false, career: String, topicKey: String, title: String, stageTitle: String }],
      resources: [{ _id: false, slug: String, title: String, url: String, provider: String, type: { type: String } }],
      projects: [{ _id: false, slug: String, title: String, difficulty: String, hours: Number }],
    },
    ranking: [{ _id: false, career, title: String, score: Number, band }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
resultSchema.index({ user: 1, createdAt: -1 })

export type ResultRecord = InferSchemaType<typeof resultSchema> & { _id: Types.ObjectId; createdAt: Date }
export const CareerAssessmentResultModel = model('CareerAssessmentResult', resultSchema)
