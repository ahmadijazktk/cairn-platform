import { type InferSchemaType, model, Schema } from 'mongoose'

/**
 * A career's learning roadmap: ordered stages, each with ordered topics.
 *
 * Stages and topics are embedded subdocuments because they are always read
 * together and belong to exactly one roadmap. Each has a stable `key` (unique
 * within its roadmap) instead of an ObjectId, so progress, and later resources,
 * courses and quizzes, can reference "roadmap topic X" across re-seeds.
 */
const topicSchema = new Schema(
  {
    key: { type: String, required: true },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    why: { type: String, required: true },
    prerequisites: { type: [String], default: [] },
    concepts: { type: [String], default: [] },
    outcome: { type: String, required: true },
    hours: { type: Number, required: true, min: 1 },
    optional: { type: Boolean, default: false },
    formerKeys: { type: [String], default: [] },
  },
  { _id: false },
)

const stageSchema = new Schema(
  {
    key: { type: String, required: true },
    title: { type: String, required: true },
    level: { type: String, required: true, enum: ['foundation', 'intermediate', 'advanced'] },
    description: { type: String, required: true },
    objectives: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    technologies: { type: [String], default: [] },
    exercises: { type: [String], default: [] },
    outcomes: { type: [String], default: [] },
    checkpoint: { type: String, required: true },
    topics: { type: [topicSchema], default: [] },
  },
  { _id: false },
)

const roadmapSchema = new Schema(
  {
    careerPath: { type: Schema.Types.ObjectId, ref: 'CareerPath', required: true },
    version: { type: Number, required: true, min: 1 },
    /** Hash of the authored content, so the sync only writes when something changed. */
    contentHash: { type: String, required: true },
    stages: { type: [stageSchema], default: [] },
    retiredTopicKeys: { type: [String], default: [] },
  },
  { timestamps: true },
)

roadmapSchema.index({ careerPath: 1 }, { unique: true })

export type Roadmap = InferSchemaType<typeof roadmapSchema>
export type RoadmapStage = Roadmap['stages'][number]
export type RoadmapTopic = RoadmapStage['topics'][number]
export const RoadmapModel = model('Roadmap', roadmapSchema)
