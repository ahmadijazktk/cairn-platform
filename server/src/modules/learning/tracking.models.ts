import { type InferSchemaType, model, Schema, type Types } from 'mongoose'

/**
 * Kinds of learning that count: each is a thing the learner completed in
 * CAIRN. Opening a page never creates one.
 */
export const learningKinds = ['topic', 'lesson', 'quiz', 'task', 'session', 'practice'] as const
/**
 * Larger results built from the kinds above (the last lesson of a course, the
 * last task of a milestone). They drive goals and achievements but are not
 * counted again as separate learning, so nothing is counted twice.
 */
export const milestoneKinds = ['milestone', 'course', 'project', 'submission'] as const
export const activityKinds = [...learningKinds, ...milestoneKinds] as const
export type ActivityKind = (typeof activityKinds)[number]
export type LearningKind = (typeof learningKinds)[number]

/**
 * A ledger of the learner's completed learning, derived from the records the
 * features already keep (roadmap progress, enrollments, quiz attempts, project
 * work and logged sessions); see activity.sync.ts.
 *
 * `key` identifies the real-world thing ("lesson:<course>:<lesson>"), and is
 * unique per user, so re-marking something complete never adds a second
 * record. Undoing a completion sets `revokedAt` instead of deleting, and
 * completing it again restores the original record and date: toggling a
 * checkbox cannot manufacture new learning days.
 */
const learningActivitySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true, maxlength: 300 },
    kind: { type: String, enum: activityKinds, required: true },
    /** The learner's local calendar day it happened on, "YYYY-MM-DD". */
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    /** When it happened. */
    at: { type: Date, required: true },
    label: { type: String, required: true, maxlength: 200 },
    /** Where it lives in the app, for links (e.g. a course slug). */
    context: { type: String, default: null, maxlength: 200 },
    minutes: { type: Number, default: null },
    /**
     * False for a study session logged for a day more than one day before it
     * was logged: it still counts towards totals, but cannot fill in a past
     * streak.
     */
    countsForStreak: { type: Boolean, default: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

learningActivitySchema.index({ user: 1, key: 1 }, { unique: true })
learningActivitySchema.index({ user: 1, revokedAt: 1, date: -1 })
// Platform statistics over a date range.
learningActivitySchema.index({ at: -1 })

export type LearningActivity = InferSchemaType<typeof learningActivitySchema>
export type LearningActivityRecord = LearningActivity & { _id: Types.ObjectId; createdAt: Date }
export const LearningActivityModel = model('LearningActivity', learningActivitySchema)

/**
 * Per-learner state that is costly or impossible to recompute on every read:
 * the streak (recomputed from the ledger after each change), which weeks met
 * their goal, and which reminders were already handled, so none is sent twice.
 */
const learningStatsSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    /** The last local day with qualifying learning. */
    lastActiveDate: { type: String, default: null },
    /** Mondays ("YYYY-MM-DD") of weeks whose goal was met, newest last, at most two years. */
    goalWeeks: { type: [String], default: [] },
    /** Local days whose daily goal was met and announced. */
    lastDailyGoalDate: { type: String, default: null },
    /** Local days on which each reminder was handled (sent or skipped). */
    plannedReminderDate: { type: String, default: null },
    goalNudgeDate: { type: String, default: null },
    /** Monday of the last week a summary was created for. */
    summaryWeek: { type: String, default: null },
    syncedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

learningStatsSchema.index({ user: 1 }, { unique: true })

export type LearningStats = InferSchemaType<typeof learningStatsSchema>
export const LearningStatsModel = model('LearningStats', learningStatsSchema)

/** An achievement a learner earned. The catalogue lives in achievements.ts. */
const userAchievementSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true, maxlength: 60 },
    /** The local day of the learning that earned it. */
    date: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

userAchievementSchema.index({ user: 1, key: 1 }, { unique: true })

export const UserAchievementModel = model('UserAchievement', userAchievementSchema)
