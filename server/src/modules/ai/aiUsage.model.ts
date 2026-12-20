import { type InferSchemaType, model, Schema } from 'mongoose'

export const aiFeatures = ['assistant', 'career-discovery'] as const
export type AIFeature = (typeof aiFeatures)[number]

/**
 * One record per call to an AI provider. Token counts and cost are stored only
 * when the provider reported them (cost also needs configured prices); never guessed.
 * No prompt or reply text is kept here.
 */
const aiUsageSchema = new Schema(
  {
    /** Null once the account is deleted: the usage record stays for cost totals, without the person. */
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    feature: { type: String, enum: aiFeatures, required: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    status: { type: String, enum: ['success', 'error'], required: true },
    errorCode: { type: String, default: null },
    inputTokens: { type: Number, default: null },
    outputTokens: { type: Number, default: null },
    totalTokens: { type: Number, default: null },
    estimatedCostUsd: { type: Number, default: null },
    latencyMs: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

aiUsageSchema.index({ user: 1, feature: 1, createdAt: -1 })
aiUsageSchema.index({ createdAt: -1 })

export type AIUsageRecord = InferSchemaType<typeof aiUsageSchema>
export const AIUsageModel = model('AIUsage', aiUsageSchema)
