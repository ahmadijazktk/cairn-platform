import { model, Schema, Types } from 'mongoose'

/**
 * A pending password reset. Only a SHA-256 hash of the token is stored, so a
 * database leak does not reveal usable reset links.
 */
const passwordResetSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

passwordResetSchema.index({ tokenHash: 1 }, { unique: true })
passwordResetSchema.index({ user: 1 })
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const PasswordResetModel = model('PasswordReset', passwordResetSchema)
