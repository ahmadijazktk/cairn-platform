import { type InferSchemaType, model, Schema } from 'mongoose'

/**
 * Profile pictures, stored in MongoDB so they survive on hosts without a
 * lasting disk (such as Vercel). Images are capped at 2 MB, well under the
 * 16 MB document limit, and each user has at most one.
 */
const avatarSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contentType: { type: String, required: true, enum: ['image/png', 'image/jpeg', 'image/webp'] },
    data: { type: Buffer, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

avatarSchema.index({ user: 1 })

export type AvatarRecord = InferSchemaType<typeof avatarSchema>
export const AvatarModel = model('Avatar', avatarSchema)
