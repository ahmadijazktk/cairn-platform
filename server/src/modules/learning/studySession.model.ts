import { type InferSchemaType, model, Schema, Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

/**
 * A block of study the learner logged themselves. Until roadmaps and courses
 * exist, these are the only learning records CAIRN has, and every progress
 * figure on the dashboard is computed from them.
 */
const studySessionSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    /** The learner's local calendar day, "YYYY-MM-DD". */
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    minutes: { type: Number, required: true, min: 5, max: 720 },
    topic: { type: String, required: true, trim: true, maxlength: 80 },
    /** The career path the learner had chosen when logging, for per-path progress later. */
    careerPath: { type: String, enum: [...careerPathSlugs, null], default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

// Every query is "this user's sessions, newest day first".
studySessionSchema.index({ user: 1, date: -1, createdAt: -1 })

export type StudySession = InferSchemaType<typeof studySessionSchema>
export const StudySessionModel = model('StudySession', studySessionSchema)
