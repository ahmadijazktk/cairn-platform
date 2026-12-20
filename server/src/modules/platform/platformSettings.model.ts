import { type InferSchemaType, model, Schema } from 'mongoose'

/**
 * Site-wide settings staff can change without a deploy. One document, keyed
 * "platform". Nothing here is secret: API keys and other credentials live in
 * the server environment only, never in the database.
 */
const platformSettingsSchema = new Schema(
  {
    key: { type: String, required: true, enum: ['platform'], default: 'platform' },
    announcement: {
      active: { type: Boolean, default: false },
      message: { type: String, default: '', maxlength: 280 },
      tone: { type: String, enum: ['info', 'success', 'warning'], default: 'info' },
      linkUrl: { type: String, default: null, maxlength: 300 },
      linkLabel: { type: String, default: null, maxlength: 40 },
    },
    maintenance: {
      active: { type: Boolean, default: false },
      message: { type: String, default: '', maxlength: 280 },
    },
    /** Shown beside the community feed. Empty means the default rules. */
    communityRules: { type: [{ type: String, maxlength: 200 }], default: [] },
    moderation: {
      /** Distinct open reports that hide content until a moderator reviews it. */
      autoHoldReports: { type: Number, min: 2, max: 20, default: 3 },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
)

platformSettingsSchema.index({ key: 1 }, { unique: true })

export type PlatformSettings = InferSchemaType<typeof platformSettingsSchema>
export const PlatformSettingsModel = model('PlatformSettings', platformSettingsSchema)
