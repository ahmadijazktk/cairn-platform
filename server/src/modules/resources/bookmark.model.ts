import { model, Schema } from 'mongoose'

/**
 * A learner's saved resource. One document per (user, resource): the unique
 * index makes saving idempotent and duplicates impossible.
 */
const bookmarkSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    resource: { type: Schema.Types.ObjectId, ref: 'Resource', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

bookmarkSchema.index({ user: 1, resource: 1 }, { unique: true })
bookmarkSchema.index({ user: 1, createdAt: -1 })
bookmarkSchema.index({ resource: 1 })

export const BookmarkModel = model('ResourceBookmark', bookmarkSchema)
