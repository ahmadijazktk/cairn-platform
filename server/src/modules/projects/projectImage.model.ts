import { model, Schema } from 'mongoose'

/**
 * A screenshot uploaded for a project submission or portfolio entry, stored
 * like avatars so it works on any host. Served only to its owner, or to
 * anyone when it belongs to a public portfolio entry.
 */
const projectImageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contentType: { type: String, enum: ['image/png', 'image/jpeg', 'image/webp'], required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

projectImageSchema.index({ user: 1 })

export const ProjectImageModel = model('ProjectImage', projectImageSchema)
