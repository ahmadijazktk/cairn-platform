import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

/**
 * One project on a learner's portfolio. A CAIRN project entry points to its
 * submission (the single source of its links, write-up and screenshots); an
 * external entry carries its own details. Entries are private until the
 * learner makes them public, and the public page also requires the
 * portfolio itself to be public.
 */
const portfolioEntrySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['cairn', 'external'], required: true },
    submission: { type: Schema.Types.ObjectId, ref: 'ProjectSubmission', default: null },
    // External projects only.
    title: { type: String, default: null, maxlength: 120 },
    description: { type: String, default: null, maxlength: 2000 },
    repoUrl: { type: String, default: null, maxlength: 500 },
    liveUrl: { type: String, default: null, maxlength: 500 },
    technologies: { type: [String], default: [] },
    images: { type: [{ type: Schema.Types.ObjectId, ref: 'ProjectImage' }], default: [] },
    // Presentation.
    visibility: { type: String, enum: ['private', 'public'], default: 'private' },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
)

portfolioEntrySchema.index({ user: 1, order: 1 })
portfolioEntrySchema.index({ user: 1, submission: 1 }, { unique: true, partialFilterExpression: { kind: 'cairn' } })
portfolioEntrySchema.index({ images: 1 })

export type PortfolioEntry = InferSchemaType<typeof portfolioEntrySchema>
export type PortfolioEntryRecord = PortfolioEntry & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const PortfolioEntryModel = model('PortfolioProject', portfolioEntrySchema)
