import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

/**
 * Categories match the learner's notification preferences one to one, except
 * `account`, which carries notices about their own content (moderation) and
 * cannot be switched off.
 */
export const notificationCategories = ['community', 'learning', 'achievements', 'reminders', 'weeklySummary', 'partners', 'account'] as const
export type NotificationCategory = (typeof notificationCategories)[number]

/** Notifications are kept for six months, then MongoDB removes them. */
const RETENTION_SECONDS = 180 * 24 * 60 * 60

/**
 * One in-app notification for one learner. `key` names the event it is about
 * (for example "comment:<id>"), unique per recipient, so the same event never
 * notifies anyone twice, even when it is processed twice.
 */
const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, enum: notificationCategories, required: true },
    type: { type: String, required: true, maxlength: 60 },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 500 },
    /** The member whose action caused it, if any. */
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    /** An in-app path ("/dashboard/…") to open when it is clicked. */
    link: { type: String, default: null, maxlength: 300, match: /^\/(?!\/)/ },
    key: { type: String, default: null, maxlength: 200 },
    readAt: { type: Date, default: null },
    /** Set only when an email really left the server. */
    emailedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

notificationSchema.index({ user: 1, createdAt: -1 })
notificationSchema.index({ user: 1, readAt: 1 })
notificationSchema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } })
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS })

export type Notification = InferSchemaType<typeof notificationSchema>
export type NotificationRecord = Notification & { _id: Types.ObjectId; createdAt: Date }
export const NotificationModel = model('Notification', notificationSchema)
