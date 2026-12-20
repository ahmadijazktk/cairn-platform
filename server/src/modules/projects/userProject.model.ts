import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

export const projectStatuses = ['not-started', 'in-progress', 'paused', 'completed', 'abandoned'] as const
export type ProjectStatus = (typeof projectStatuses)[number]

/**
 * One learner's work on one project. Task completion is stored by task key,
 * so it survives edits to the project: a task removed from the project keeps
 * its record here but no longer counts towards progress. Status changes are
 * appended to `history` rather than overwritten.
 */
const userProjectSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    projectSlug: { type: String, required: true },
    status: { type: String, enum: projectStatuses, default: 'not-started' },
    completedTasks: {
      type: [new Schema({ taskKey: { type: String, required: true }, completedAt: { type: Date, required: true } }, { _id: false })],
      default: [],
    },
    history: {
      type: [new Schema({ status: { type: String, enum: projectStatuses, required: true }, at: { type: Date, required: true } }, { _id: false })],
      default: [],
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    lastActivityAt: { type: Date, required: true },
  },
  { timestamps: true },
)

userProjectSchema.index({ user: 1, project: 1 }, { unique: true })
userProjectSchema.index({ user: 1, lastActivityAt: -1 })

export type UserProject = InferSchemaType<typeof userProjectSchema>
export type UserProjectRecord = UserProject & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const UserProjectModel = model('UserProject', userProjectSchema)
