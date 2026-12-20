import { type HydratedDocument, type InferSchemaType, model, Schema } from 'mongoose'
import { careerPathSlugs, experienceLevels, interestAreas } from '../../config/catalog.js'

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

/** Targets the learner sets for themselves, in minutes. Null means "no goal set". */
const learningGoalsSchema = new Schema(
  {
    dailyMinutes: { type: Number, min: 5, max: 600, default: null },
    weeklyMinutes: { type: Number, min: 15, max: 4200, default: null },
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
    /** Ready for the admin dashboard; every account starts as a learner. */
    role: { type: String, enum: ['learner', 'admin'], default: 'learner' },
    /** Lets an administrator disable an account without deleting its data. */
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    /** Set once email verification exists; unused until then. */
    emailVerifiedAt: { type: Date, default: null },
    profile: { type: profileSchema, required: true },
    learningGoals: { type: learningGoalsSchema, default: () => ({}) },
    portfolio: { type: portfolioSettingsSchema, default: () => ({}) },
    passwordChangedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
)

userSchema.index({ email: 1 }, { unique: true })
// Supports future discovery features ("learners on this path") and admin filtering.
userSchema.index({ 'profile.careerPath': 1 })
userSchema.index({ role: 1, status: 1 })
userSchema.index({ 'portfolio.handle': 1 }, { unique: true, partialFilterExpression: { 'portfolio.handle': { $type: 'string' } } })

export type User = InferSchemaType<typeof userSchema>
export type UserDocument = HydratedDocument<User>

export const UserModel = model('User', userSchema)
