import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'
import { projectLevels } from '../../content/projects/types.js'
import { publicationStatuses } from '../resources/resource.model.js'

/**
 * A practical project. Milestones and their tasks are embedded with stable
 * keys: they are always read with their project and only change when the
 * project's content changes. Each learner's progress lives in UserProject and
 * refers to tasks by key, so shared definitions stay separate from personal
 * progress.
 */
const keyRule = { type: String, required: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 100 }
const list = { type: [String], default: [] }

const taskSchema = new Schema(
  { key: keyRule, title: { type: String, required: true, maxlength: 200 }, detail: { type: String, default: null, maxlength: 400 } },
  { _id: false },
)

const milestoneSchema = new Schema(
  {
    key: keyRule,
    title: { type: String, required: true, maxlength: 160 },
    summary: { type: String, required: true, maxlength: 400 },
    guidance: list,
    tasks: { type: [taskSchema], default: [] },
  },
  { _id: false },
)

const refSchema = (keyName: 'topicKey' | 'stageKey') =>
  new Schema(
    {
      career: { type: String, required: true, enum: careerPathSlugs },
      [keyName]: { type: String, required: true },
      title: { type: String, required: true },
    },
    { _id: false },
  )

const projectSchema = new Schema(
  {
    slug: keyRule,
    title: { type: String, required: true, trim: true, maxlength: 160 },
    summary: { type: String, required: true, maxlength: 240 },
    overview: { type: String, required: true, maxlength: 2000 },
    problem: { type: String, required: true, maxlength: 1000 },
    career: { type: String, required: true, enum: careerPathSlugs },
    difficulty: { type: String, required: true, enum: projectLevels },
    hours: { type: Number, required: true, min: 1, max: 500 },
    skills: list,
    technologies: list,
    objectives: list,
    features: list,
    technicalRequirements: list,
    stack: list,
    deliverables: list,
    acceptanceCriteria: list,
    prerequisites: list,
    stages: { type: [refSchema('stageKey')], default: [] },
    topics: { type: [refSchema('topicKey')], default: [] },
    /** Slugs of library resources; resolved to published resources when read. */
    resources: list,
    milestones: { type: [milestoneSchema], default: [] },
    taskCount: { type: Number, default: 0 },
    status: { type: String, enum: publicationStatuses, default: 'draft' },
    managedBy: { type: String, enum: ['seed', 'admin'], required: true },
    contentHash: { type: String, default: null },
    order: { type: Number, default: 100_000 },
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
)

projectSchema.index({ slug: 1 }, { unique: true })
projectSchema.index({ status: 1, order: 1 })
projectSchema.index({ status: 1, career: 1 })
projectSchema.index({ 'stages.career': 1, 'stages.stageKey': 1 })
projectSchema.index({ 'topics.career': 1, 'topics.topicKey': 1 })

export type Project = InferSchemaType<typeof projectSchema>
export type ProjectRecord = Project & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const ProjectModel = model('Project', projectSchema)

/** All task keys of a project, in order. */
export const taskKeysOf = (project: Pick<ProjectRecord, 'milestones'>) => project.milestones.flatMap((m) => m.tasks.map((t) => t.key))
