import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

export const partnershipStatuses = ['pending', 'active', 'declined', 'cancelled', 'ended'] as const
export type PartnershipStatus = (typeof partnershipStatuses)[number]

/**
 * An accountability partnership between two members, from request to end.
 *
 * Accepting a request is the consent to share progress: each side then shares
 * a short summary (streak, active days and goal status this week, never the
 * individual activities), and can stop sharing at any time without ending the
 * partnership. `open` is set only while the request is pending or the
 * partnership is active, so a pair can have at most one open record.
 */
const partnershipSchema = new Schema(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Both ids, sorted, so the pair is the same whichever side asked. */
    pairKey: { type: String, required: true },
    status: { type: String, enum: partnershipStatuses, default: 'pending' },
    open: { type: Boolean, default: true },
    message: { type: String, default: '', maxlength: 280 },
    sharing: {
      requester: { type: Boolean, default: true },
      recipient: { type: Boolean, default: true },
    },
    /** The local day each side last sent encouragement: once a day each. */
    encouraged: {
      requester: { type: String, default: null },
      recipient: { type: String, default: null },
    },
    respondedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    endedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
)

partnershipSchema.index({ pairKey: 1 }, { unique: true, partialFilterExpression: { open: true } })
partnershipSchema.index({ requester: 1, status: 1 })
partnershipSchema.index({ recipient: 1, status: 1 })
partnershipSchema.index({ pairKey: 1, status: 1, updatedAt: -1 })

export type Partnership = InferSchemaType<typeof partnershipSchema>
export type PartnershipRecord = Partnership & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const PartnershipModel = model('AccountabilityPartnership', partnershipSchema)
