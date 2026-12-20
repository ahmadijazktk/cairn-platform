import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'
import { difficulties, languages, pricings } from '../../content/learning/types.js'
import { publicationStatuses } from '../resources/resource.model.js'

/**
 * A course: an ordered set of modules and lessons that link to the provider's
 * own pages. Modules and lessons are embedded with stable keys (they are
 * always read with their course), and lesson progress is stored against those
 * keys in CourseEnrollment.
 */
const keyRule = { type: String, required: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 80 }

const topicRefSchema = new Schema(
  {
    career: { type: String, required: true, enum: careerPathSlugs },
    topicKey: { type: String, required: true },
  },
  { _id: false },
)

const lessonSchema = new Schema(
  {
    key: keyRule,
    title: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, required: true, match: /^https:\/\//, maxlength: 600 },
    summary: { type: String, default: null, maxlength: 400 },
    topics: { type: [topicRefSchema], default: [] },
  },
  { _id: false },
)

const moduleSchema = new Schema(
  {
    key: keyRule,
    title: { type: String, required: true, trim: true, maxlength: 160 },
    summary: { type: String, default: null, maxlength: 400 },
    lessons: { type: [lessonSchema], default: [] },
  },
  { _id: false },
)

const courseSchema = new Schema(
  {
    slug: { ...keyRule, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 800 },
    provider: { type: String, required: true, trim: true, maxlength: 120 },
    arrangedBy: { type: String, enum: ['provider', 'cairn'], required: true },
    url: { type: String, required: true, match: /^https:\/\//, maxlength: 600 },
    imageUrl: { type: String, default: null, match: /^https:\/\//, maxlength: 600 },
    objectives: { type: [String], default: [] },
    careers: { type: [String], enum: careerPathSlugs, default: [] },
    technologies: { type: [String], default: [] },
    difficulty: { type: String, required: true, enum: difficulties },
    pricing: { type: String, required: true, enum: pricings },
    language: { type: String, enum: languages, default: 'en' },
    duration: { type: String, default: null, maxlength: 80 },
    modules: { type: [moduleSchema], default: [] },
    status: { type: String, enum: publicationStatuses, default: 'draft' },
    managedBy: { type: String, enum: ['seed', 'admin'], required: true },
    contentHash: { type: String, default: null },
    order: { type: Number, default: 100_000 },
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
)

courseSchema.pre('validate', function () {
  this.searchText = [this.title, this.provider, this.description, ...this.technologies].join(' ').toLowerCase()
})

courseSchema.index({ slug: 1 }, { unique: true })
courseSchema.index({ status: 1, order: 1 })
courseSchema.index({ status: 1, careers: 1 })

export type Course = InferSchemaType<typeof courseSchema>
export type CourseRecord = Course & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const CourseModel = model('Course', courseSchema)
