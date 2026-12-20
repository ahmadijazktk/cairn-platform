import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

/**
 * A record of one staff action: who did what to which record, and when.
 *
 * Append-only: the API has no route that edits or deletes entries, and the
 * model refuses updates and deletes so application code cannot do it either.
 * Metadata is filtered before it is stored (see audit.service.ts), so entries
 * never hold passwords, tokens, keys or email addresses.
 */
const auditLogSchema = new Schema(
  {
    /** Null when the action came from a server script (for example make-admin). */
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, required: true, maxlength: 20 },
    action: { type: String, required: true, maxlength: 60 },
    targetType: { type: String, required: true, maxlength: 40 },
    targetId: { type: String, required: true, maxlength: 120 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false },
)

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ action: 1, createdAt: -1 })
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 })
auditLogSchema.index({ actor: 1, createdAt: -1 })

const immutable = () => {
  throw new Error('Audit log entries cannot be changed or deleted.')
}
for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete'] as const)
  auditLogSchema.pre(op, immutable)
auditLogSchema.pre('save', function () {
  if (!this.isNew) immutable()
})

export type AuditLog = InferSchemaType<typeof auditLogSchema>
export type AuditLogRecord = AuditLog & { _id: Types.ObjectId; createdAt: Date }
export const AuditLogModel = model('AuditLog', auditLogSchema)
