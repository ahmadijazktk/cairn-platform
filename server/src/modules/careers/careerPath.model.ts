import { type InferSchemaType, model, Schema } from 'mongoose'
import { careerPathSlugs, interestAreas } from '../../config/catalog.js'

/**
 * Shared career content: one document per career path, written by the catalogue
 * sync from src/content. Users reference careers by their stable slug.
 */
const careerPathSchema = new Schema(
  {
    slug: { type: String, required: true, enum: careerPathSlugs },
    title: { type: String, required: true },
    field: { type: String, required: true, enum: interestAreas },
    tagline: { type: String, required: true },
    summary: { type: String, required: true },
    overview: { type: [String], default: [] },
    dayToDay: { type: String, required: true },
    responsibilities: { type: [String], default: [] },
    skills: {
      core: { type: [String], default: [] },
      professional: { type: [String], default: [] },
    },
    technologies: { type: [{ _id: false, group: String, items: [String] }], default: [] },
    prerequisites: { type: [String], default: [] },
    roles: { type: [{ _id: false, title: String, level: { type: String, enum: ['Entry', 'Mid', 'Senior'] } }], default: [] },
    industries: { type: [String], default: [] },
    goodFit: { type: [String], default: [] },
    difficulty: { type: Number, required: true, min: 1, max: 3 },
    duration: {
      label: { type: String, required: true },
      minMonths: { type: Number, required: true },
      maxMonths: { type: Number, required: true },
    },
    related: { type: [{ type: String, enum: careerPathSlugs }], default: [] },
    /** Display order in listings. */
    order: { type: Number, required: true },
    /**
     * Draft careers are left out of listings and recommendations. Their pages
     * still open, so learners already following one keep their roadmap.
     */
    status: { type: String, enum: ['published', 'draft'], default: 'published' },
    /** 'admin' once edited in the admin dashboard; the content sync then leaves the career and roadmap alone. */
    managedBy: { type: String, enum: ['seed', 'admin'], default: 'seed' },
  },
  { timestamps: true },
)

careerPathSchema.index({ slug: 1 }, { unique: true })
careerPathSchema.index({ order: 1 })

export type CareerPath = InferSchemaType<typeof careerPathSchema>
export const CareerPathModel = model('CareerPath', careerPathSchema)
