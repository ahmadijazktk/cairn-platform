import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'
import {
  difficulties,
  languages,
  pricings,
  resourceCategories,
  resourceTypes,
} from '../../content/learning/types.js'
import { linkStatuses } from './linkCheck.js'

export const publicationStatuses = ['draft', 'published', 'archived'] as const
export type PublicationStatus = (typeof publicationStatuses)[number]

/**
 * A curated external learning resource. CAIRN stores only what it says about
 * the resource and a link to the original; it never hosts the material.
 *
 * `managedBy` decides who owns a record: `seed` records follow the authored
 * content in src/content/learning; once an admin edits one it becomes `admin`
 * and the seed no longer overwrites it.
 */
const topicRefSchema = new Schema(
  {
    career: { type: String, required: true, enum: careerPathSlugs },
    topicKey: { type: String, required: true },
  },
  { _id: false },
)

const verificationSchema = new Schema(
  {
    status: { type: String, enum: linkStatuses, default: 'unchecked' },
    httpStatus: { type: Number, default: null },
    finalUrl: { type: String, default: null },
    note: { type: String, default: null },
    checkedAt: { type: Date, default: null },
  },
  { _id: false },
)

const resourceSchema = new Schema(
  {
    slug: { type: String, required: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    url: { type: String, required: true, match: /^https:\/\//, maxlength: 600 },
    imageUrl: { type: String, default: null, match: /^https:\/\//, maxlength: 600 },
    provider: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, required: true, enum: resourceTypes },
    category: { type: String, required: true, enum: resourceCategories },
    difficulty: { type: String, required: true, enum: difficulties },
    pricing: { type: String, required: true, enum: pricings },
    language: { type: String, required: true, enum: languages, default: 'en' },
    duration: { type: String, default: null, maxlength: 80 },
    technologies: { type: [String], default: [] },
    careers: { type: [String], enum: careerPathSlugs, default: [] },
    topics: { type: [topicRefSchema], default: [] },
    status: { type: String, enum: publicationStatuses, default: 'draft' },
    verification: { type: verificationSchema, default: () => ({}) },
    managedBy: { type: String, enum: ['seed', 'admin'], required: true },
    contentHash: { type: String, default: null },
    /** Curated display order; admin-created resources sort after seeded ones. */
    order: { type: Number, default: 100_000 },
    /** Lower-case text the search runs over. Rebuilt on every save. */
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
)

resourceSchema.pre('validate', function () {
  // Careers are derived from the linked topics alone, so editing topics keeps them right.
  this.careers = [...new Set(this.topics.map((topic) => topic.career))]
  this.searchText = [this.title, this.provider, this.description, ...this.technologies].join(' ').toLowerCase()
})

resourceSchema.index({ slug: 1 }, { unique: true })
resourceSchema.index({ status: 1, order: 1 })
resourceSchema.index({ status: 1, careers: 1, order: 1 })
resourceSchema.index({ status: 1, 'topics.career': 1, 'topics.topicKey': 1 })
resourceSchema.index({ status: 1, technologies: 1 })

export type Resource = InferSchemaType<typeof resourceSchema>
export type ResourceRecord = Resource & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const ResourceModel = model('Resource', resourceSchema)
