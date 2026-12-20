import { type InferSchemaType, model, Schema, Types } from 'mongoose'

/**
 * One document per signed-in browser. The session cookie carries a signed JWT
 * that names this document; deleting it signs that browser out immediately,
 * which a stateless JWT alone cannot do.
 */
const sessionSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    userAgent: { type: String, default: '', maxlength: 300 },
    lastSeenAt: { type: Date, default: () => new Date() },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

// MongoDB removes expired sessions on its own.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
sessionSchema.index({ user: 1 })

export type Session = InferSchemaType<typeof sessionSchema>
export const SessionModel = model('Session', sessionSchema)
