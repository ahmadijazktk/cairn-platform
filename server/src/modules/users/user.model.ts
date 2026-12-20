import { type HydratedDocument, type InferSchemaType, model, Schema } from 'mongoose'
import { careerPathSlugs, experienceLevels, interestAreas } from '../../config/catalog.js'
import { roles } from './roles.js'

/**
 * The profile is embedded in the user document: it is always read with the
 * account, and a single document keeps registration atomic on a standalone
 * MongoDB. Features that grow without bound (progress, posts, notifications)
 * belong in their own collections that reference `User._id`.
 */
const profileSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    avatarUrl: { type: String, default: null },
    bio: { type: String, default: '', maxlength: 280 },
    experienceLevel: { type: String, enum: [...experienceLevels, null], default: null },
    interests: { type: [{ type: String, enum: interestAreas }], default: [] },
    careerGoals: { type: String, default: '', maxlength: 500 },
    careerPath: { type: String, enum: [...careerPathSlugs, null], default: null },
    skills: { type: [{ type: String, maxlength: 40 }], default: [] },
    githubUrl: { type: String, default: null },
    linkedinUrl: { type: String, default: null },
  },
  { _id: false },
)

/** Weekly counts of completed learning, by kind. Null means "no target for this". */
const weeklyTargetsSchema = new Schema(
  {
    topics: { type: Number, min: 1, max: 50, default: null },
    lessons: { type: Number, min: 1, max: 50, default: null },
    quizzes: { type: Number, min: 1, max: 50, default: null },
    milestones: { type: Number, min: 1, max: 20, default: null },
  },
  { _id: false },
)

/**
 * Targets the learner sets for themselves. Null means "no goal set". Minutes
 * come from logged study sessions; the weekly targets count completed roadmap
 * topics, lessons, quizzes and project milestones. Paused goals keep their
 * values but are not tracked or reminded about.
 */
const learningGoalsSchema = new Schema(
  {
    dailyMinutes: { type: Number, min: 5, max: 600, default: null },
    weeklyMinutes: { type: Number, min: 15, max: 4200, default: null },
    daysPerWeek: { type: Number, min: 1, max: 7, default: null },
    weekly: { type: weeklyTargetsSchema, default: () => ({}) },
    pausedAt: { type: Date, default: null },
  },
  { _id: false },
)

/** Which notifications the learner wants. In-app notifications are the default; email needs SMTP. */
const notificationPrefsSchema = new Schema(
  {
    community: { type: Boolean, default: true },
    learning: { type: Boolean, default: true },
    achievements: { type: Boolean, default: true },
    reminders: { type: Boolean, default: true },
    weeklySummary: { type: Boolean, default: true },
    partners: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
  },
  { _id: false },
)

/** A planned learning time, in the learner's own time zone. Off until the learner turns it on. */
const reminderSchema = new Schema(
  {
    enabled: { type: Boolean, default: false },
    /** Local clock time, "HH:MM". */
    time: { type: String, default: '19:00', match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    /** 0 = Monday … 6 = Sunday. */
    days: { type: [{ type: Number, min: 0, max: 6 }], default: () => [0, 1, 2, 3, 4] },
  },
  { _id: false },
)

const settingsSchema = new Schema(
  {
    /** IANA time zone; null until the browser reports it or the learner chooses one. */
    timezone: { type: String, default: null, maxlength: 64 },
    notifications: { type: notificationPrefsSchema, default: () => ({}) },
    reminder: { type: reminderSchema, default: () => ({}) },
  },
  { _id: false },
)

/**
 * Public portfolio settings. The portfolio is private until the learner
 * chooses a handle and makes it public; only then is /u/:handle served.
 */
const portfolioSettingsSchema = new Schema(
  {
    handle: { type: String, default: null, lowercase: true, trim: true, match: /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/ },
    visibility: { type: String, enum: ['private', 'public'], default: 'private' },
    headline: { type: String, default: '', maxlength: 120 },
    /** Show the GitHub and LinkedIn links from the profile on the public page. */
    showLinks: { type: Boolean, default: true },
  },
  { _id: false },
)

const userSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    /** Every account starts as a learner; see roles.ts for what each role may do. */
    role: { type: String, enum: roles, default: 'learner' },
    /** Lets an administrator or moderator disable an account without deleting its data. */
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    /** Why and when the account was suspended, shown to staff only. */
    suspension: {
      type: new Schema(
        { reason: { type: String, maxlength: 500, default: '' }, at: { type: Date, required: true }, by: { type: Schema.Types.ObjectId, ref: 'User', default: null } },
        { _id: false },
      ),
      default: null,
    },
    /** Set once email verification exists; unused until then. */
    emailVerifiedAt: { type: Date, default: null },
    profile: { type: profileSchema, required: true },
    learningGoals: { type: learningGoalsSchema, default: () => ({}) },
    portfolio: { type: portfolioSettingsSchema, default: () => ({}) },
    settings: { type: settingsSchema, default: () => ({}) },
    passwordChangedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
)

userSchema.index({ email: 1 }, { unique: true })
// Supports future discovery features ("learners on this path") and admin filtering.
userSchema.index({ 'profile.careerPath': 1 })
userSchema.index({ role: 1, status: 1 })
// Admin statistics: registrations over time.
userSchema.index({ createdAt: -1 })
// The reminder sweep only visits learners who turned reminders on.
userSchema.index({ 'settings.reminder.enabled': 1, status: 1 })
userSchema.index({ 'portfolio.handle': 1 }, { unique: true, partialFilterExpression: { 'portfolio.handle': { $type: 'string' } } })

export type User = InferSchemaType<typeof userSchema>
export type UserDocument = HydratedDocument<User>

export const UserModel = model('User', userSchema)
