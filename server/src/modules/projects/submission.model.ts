import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

/**
 * What a learner hands in for a project: links, a write-up and screenshots.
 * One per UserProject, updated in place. Links are stored as given: CAIRN
 * checks that they are well-formed URLs, not that the repository or site
 * works.
 */
const submissionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userProject: { type: Schema.Types.ObjectId, ref: 'UserProject', required: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    projectSlug: { type: String, required: true },
    repoUrl: { type: String, default: null, maxlength: 500 },
    liveUrl: { type: String, default: null, maxlength: 500 },
    description: { type: String, required: true, maxlength: 2000 },
    technologies: { type: [String], default: [] },
    images: { type: [{ type: Schema.Types.ObjectId, ref: 'ProjectImage' }], default: [] },
    learned: { type: String, required: true, maxlength: 2000 },
    challenges: { type: String, default: '', maxlength: 2000 },
  },
  { timestamps: true },
)

submissionSchema.index({ userProject: 1 }, { unique: true })
submissionSchema.index({ user: 1, updatedAt: -1 })
submissionSchema.index({ images: 1 })

export type Submission = InferSchemaType<typeof submissionSchema>
export type SubmissionRecord = Submission & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const SubmissionModel = model('ProjectSubmission', submissionSchema)
