import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { PortfolioEntryModel } from '../portfolio/portfolioEntry.model.js'
import { detectImageType, imageContentTypes } from '../profiles/avatar.storage.js'
import { UserModel } from '../users/user.model.js'
import { ProjectImageModel } from './projectImage.model.js'
import { SubmissionModel } from './submission.model.js'

export const MAX_PROJECT_IMAGE_BYTES = 3 * 1024 * 1024
/** Screenshots per submission or portfolio entry. */
export const MAX_IMAGES_PER_ITEM = 6
const MAX_IMAGES_PER_USER = 80
const UNUSED_GRACE_MS = 24 * 60 * 60 * 1000

export const imageUrl = (id: Types.ObjectId | string) => `/api/project-images/${String(id)}`

/** Images the user's submissions and portfolio entries refer to. */
async function referencedImageIds(userId: Types.ObjectId) {
  const [submissions, entries] = await Promise.all([
    SubmissionModel.find({ user: userId }, { images: 1 }).lean(),
    PortfolioEntryModel.find({ user: userId }, { images: 1 }).lean(),
  ])
  return new Set([...submissions, ...entries].flatMap((doc) => doc.images.map(String)))
}

/** Deletes the user's images that nothing refers to (after a grace period for uploads still being attached). */
export async function pruneImages(userId: Types.ObjectId, { includeRecent = false } = {}) {
  const used = await referencedImageIds(userId)
  const filter: Record<string, unknown> = { user: userId, _id: { $nin: [...used].map((id) => new Types.ObjectId(id)) } }
  if (!includeRecent) filter.createdAt = { $lt: new Date(Date.now() - UNUSED_GRACE_MS) }
  await ProjectImageModel.deleteMany(filter)
}

export async function saveProjectImage(userId: Types.ObjectId, buffer: Buffer) {
  const type = detectImageType(buffer)
  if (!type) throw new AppError(400, 'UNSUPPORTED_IMAGE', 'Use a JPG, PNG or WebP image.', { image: 'Use a JPG, PNG or WebP image.' })
  await pruneImages(userId)
  if ((await ProjectImageModel.countDocuments({ user: userId })) >= MAX_IMAGES_PER_USER)
    throw new AppError(409, 'IMAGE_LIMIT', 'You have reached the screenshot limit. Remove some from your projects first.')
  const image = await ProjectImageModel.create({ user: userId, contentType: imageContentTypes[type], data: buffer, size: buffer.length })
  return { id: String(image._id), url: imageUrl(image._id) }
}

/** Checks that every id is one of the user's own uploaded images. */
export async function ownImageIds(userId: Types.ObjectId, ids: string[], field = 'images') {
  if (ids.length > MAX_IMAGES_PER_ITEM) throw new AppError(400, 'VALIDATION_ERROR', `Add up to ${MAX_IMAGES_PER_ITEM} screenshots.`, { [field]: `Add up to ${MAX_IMAGES_PER_ITEM} screenshots.` })
  const unique = [...new Set(ids)]
  if (unique.some((id) => !isValidObjectId(id))) throw new AppError(400, 'VALIDATION_ERROR', 'A screenshot could not be found.', { [field]: 'A screenshot could not be found.' })
  const found = await ProjectImageModel.countDocuments({ _id: { $in: unique }, user: userId })
  if (found !== unique.length) throw new AppError(400, 'VALIDATION_ERROR', 'A screenshot could not be found.', { [field]: 'A screenshot could not be found.' })
  return unique.map((id) => new Types.ObjectId(id))
}

/**
 * An image the viewer may see: their own, or one shown by a public entry on
 * a public portfolio. Anything else is reported as missing.
 */
export async function loadVisibleImage(id: string, viewerId: Types.ObjectId | null) {
  if (!isValidObjectId(id)) return null
  const image = await ProjectImageModel.findById(id, { user: 1, contentType: 1, data: 1 }).lean()
  if (!image) return null
  if (viewerId && String(image.user) === String(viewerId)) return { image, isPublic: false }
  const owner = await UserModel.findOne({ _id: image.user, status: 'active', 'portfolio.visibility': 'public' }, { _id: 1 }).lean()
  if (!owner) return null
  const submissions = await SubmissionModel.find({ user: image.user, images: image._id }, { _id: 1 }).lean()
  const shown = await PortfolioEntryModel.exists({
    user: image.user,
    visibility: 'public',
    $or: [{ images: image._id }, { submission: { $in: submissions.map((s) => s._id) } }],
  })
  return shown ? { image, isPublic: true } : null
}
