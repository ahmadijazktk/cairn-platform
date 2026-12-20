import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import type { z } from 'zod'
import { env } from '../../config/env.js'
import { AppError, validationError } from '../../lib/errors.js'
import { sendEmail } from '../../lib/mailer.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { UserModel } from '../users/user.model.js'
import type { loginSchema, registerSchema } from './auth.schemas.js'
import { PasswordResetModel } from './passwordReset.model.js'
import { revokeUserSessions } from './session.service.js'

const BCRYPT_COST = 12
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000

/** Compared against when no account matches, so a missing email takes as long as a wrong password. */
const DUMMY_HASH = bcrypt.hashSync('cairn-timing-equaliser', BCRYPT_COST)

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')

const emailTaken = () =>
  new AppError(409, 'EMAIL_TAKEN', 'This email is already registered.', {
    email: 'An account with this email already exists. Try signing in instead.',
  })

function isDuplicateKeyError(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST)

export async function registerUser(input: z.infer<typeof registerSchema>) {
  if (await UserModel.exists({ email: input.email })) throw emailTaken()
  // A career an admin has unpublished cannot be chosen at sign-up; the learner can pick one later.
  const careerPath = input.careerPath && !(await CareerPathModel.exists({ slug: input.careerPath, status: 'draft' })) ? input.careerPath : null

  try {
    return await UserModel.create({
      email: input.email,
      passwordHash: await hashPassword(input.password),
      lastLoginAt: new Date(),
      profile: { fullName: input.fullName, careerPath },
    })
  } catch (error) {
    // Two sign-ups racing for the same email: the unique index decides.
    if (isDuplicateKeyError(error)) throw emailTaken()
    throw error
  }
}

export async function authenticate({ email, password }: z.infer<typeof loginSchema>) {
  const user = await UserModel.findOne({ email }).select('+passwordHash')
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)

  if (!user || !matches) throw invalidCredentials()
  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact support.')
  }

  user.lastLoginAt = new Date()
  await user.save()
  return user
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Starts a password reset. Always resolves the same way whether or not the
 * email belongs to an account, so the endpoint cannot be used to find users.
 */
export async function requestPasswordReset(email: string) {
  const user = await UserModel.findOne({ email, status: 'active' })
  if (!user) return

  const token = randomBytes(32).toString('hex')
  await PasswordResetModel.deleteMany({ user: user._id })
  await PasswordResetModel.create({
    user: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  })

  // The token travels in the URL fragment, which browsers never send to servers or in Referer headers.
  const link = `${env.clientUrl}/reset-password#token=${token}`
  const name = user.profile.fullName.split(' ')[0]

  // Not awaited: the response time must not reveal whether an email was sent.
  sendEmail({
    to: user.email,
    subject: 'Reset your CAIRN password',
    text:
      `Hi ${name},\n\nSomeone asked to reset the password for your CAIRN account. ` +
      `If it was you, open this link within 30 minutes to choose a new password:\n\n${link}\n\n` +
      `If you didn't ask for this, you can ignore this email. Your password won't change.\n\n— CAIRN`,
    html:
      `<p>Hi ${escapeHtml(name)},</p>` +
      `<p>Someone asked to reset the password for your CAIRN account. If it was you, ` +
      `open this link within 30 minutes to choose a new password:</p>` +
      `<p><a href="${link}">Choose a new password</a></p>` +
      `<p>If you didn't ask for this, you can ignore this email. Your password won't change.</p><p>— CAIRN</p>`,
  }).catch((error: unknown) => console.error('[mail] Failed to send password reset email:', error))
}

export async function resetPassword(token: string, password: string) {
  // Deleting while reading makes each token single-use, even under concurrent requests.
  const reset = await PasswordResetModel.findOneAndDelete({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  })
  if (!reset) {
    throw new AppError(400, 'RESET_TOKEN_INVALID', 'This reset link is invalid or has expired. Request a new one.')
  }

  const user = await UserModel.findOne({ _id: reset.user, status: 'active' })
  if (!user) throw new AppError(400, 'RESET_TOKEN_INVALID', 'This reset link is no longer valid.')

  user.passwordHash = await hashPassword(password)
  user.passwordChangedAt = new Date()
  await user.save()

  await PasswordResetModel.deleteMany({ user: user._id })
  // Anyone signed in with the old password is signed out.
  await revokeUserSessions(user.id)
}

export async function changePassword(userId: string, sessionId: string, currentPassword: string, newPassword: string) {
  const user = await UserModel.findById(userId).select('+passwordHash')
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found.')

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw validationError({ currentPassword: 'Your current password is incorrect.' }, 'Your current password is incorrect.')
  }

  user.passwordHash = await hashPassword(newPassword)
  user.passwordChangedAt = new Date()
  await user.save()

  // Keep this browser signed in; sign out every other one.
  await revokeUserSessions(user.id, sessionId)
  await PasswordResetModel.deleteMany({ user: user._id })
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}
