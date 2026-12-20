import { type InferSchemaType, model, Schema } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

export const startingLevels = ['beginner', 'some-knowledge', 'intermediate'] as const
export const weeklyPaces = ['3-5', '6-10', '11-20', '20-plus'] as const

export type StartingLevel = (typeof startingLevels)[number]
export type WeeklyPace = (typeof weeklyPaces)[number]

/**
 * One learner's progress on one career roadmap. Only what the learner did is
 * stored (which topic keys they completed, and when); every percentage is
 * calculated from the current roadmap when it is read. A learner can track
 * several roadmaps, and changing their primary path never deletes progress.
 */
const completionSchema = new Schema(
  {
    topicKey: { type: String, required: true },
    completedAt: { type: Date, required: true },
  },
  { _id: false },
)

const careerProgressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    careerSlug: { type: String, required: true, enum: careerPathSlugs },
    completedTopics: { type: [completionSchema], default: [] },
    startingLevel: { type: String, enum: [...startingLevels, null], default: null },
    weeklyPace: { type: String, enum: [...weeklyPaces, null], default: null },
    /** The topic most recently completed or reopened, used to resume. */
    lastTopicKey: { type: String, default: null },
    lastActivityAt: { type: Date, default: null },
  },
  { timestamps: true },
)

careerProgressSchema.index({ user: 1, careerSlug: 1 }, { unique: true })
// Lets the catalogue sync find learners affected by a removed topic.
careerProgressSchema.index({ careerSlug: 1, 'completedTopics.topicKey': 1 })

export type CareerProgress = InferSchemaType<typeof careerProgressSchema>
export const CareerProgressModel = model('CareerProgress', careerProgressSchema)
