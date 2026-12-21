import path from 'node:path'
import { isValidObjectId, model, Schema, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { destroyImage, displayUrl, imageStorageConfigured, StorageError, storeImage } from '../../lib/imageStorage.js'
import { detectImageType } from '../profiles/avatar.storage.js'

/**
 * Images attached to community posts and replies. The files live in image
 * storage (Cloudinary); MongoDB keeps only metadata.
 *
 * Every upload gets a record here, owned by its uploader. It starts
 * unattached; publishing a post or reply attaches it. Unattached uploads
 * older than a day (abandoned drafts) and images taken off a post or reply
 * are deleted from storage, so nothing is left behind.
 */

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024 // Vercel accepts request bodies up to 4.5 MB.
export const MAX_POST_IMAGES = 6
export const MAX_COMMENT_IMAGES = 4
const MAX_PENDING_PER_USER = 20
const PENDING_GRACE_MS = 24 * 60 * 60 * 1000
const MAX_DIMENSION = 12_000

export const imageMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type ImageMime = (typeof imageMimeTypes)[number]

const communityImageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    publicId: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    mimeType: { type: String, enum: imageMimeTypes, required: true },
    size: { type: Number, required: true },
    originalName: { type: String, default: '', maxlength: 120 },
    /** What it is attached to; null while it is only uploaded, or once released. */
    attachedTo: {
      type: new Schema({ kind: { type: String, enum: ['post', 'comment'], required: true }, id: { type: Schema.Types.ObjectId, required: true } }, { _id: false }),
      default: null,
    },
    /** Set when taken off its post or reply: deleted from storage as soon as possible. */
    releasedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
communityImageSchema.index({ user: 1, createdAt: -1 })
communityImageSchema.index({ attachedTo: 1, createdAt: 1 })
communityImageSchema.index({ 'attachedTo.id': 1 })

export const CommunityImageModel = model('CommunityImage', communityImageSchema)

/** The copy kept on a post or reply, so showing it needs no extra lookup. */
export const attachmentSchema = new Schema(
  {
    image: { type: Schema.Types.ObjectId, ref: 'CommunityImage', required: true },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    originalName: { type: String, default: '' },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false },
)

export interface Attachment {
  image: Types.ObjectId
  url: string
  publicId: string
  width: number
  height: number
  mimeType: string
  size: number
  originalName: string
  uploadedAt: Date
}

const unsupported = () => new AppError(400, 'UNSUPPORTED_IMAGE', 'Use a JPG, PNG, WebP or GIF image.', { image: 'Use a JPG, PNG, WebP or GIF image.' })

/** The real type from the file's first bytes; the browser's claim is ignored. */
export function detectCommunityImage(buffer: Buffer): ImageMime | null {
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.toString('ascii', 0, 6))) return 'image/gif'
  const t = detectImageType(buffer)
  return t === 'png' ? 'image/png' : t === 'jpg' ? 'image/jpeg' : t === 'webp' ? 'image/webp' : null
}

/** A filename safe to show: no path, no control or markup characters. */
export function safeName(name: string | undefined) {
  const base = path.basename(String(name ?? '')).normalize('NFC')
  return base.replace(/[^\p{L}\p{N} ._()-]+/gu, '_').replace(/\s+/g, ' ').trim().slice(0, 120)
}

/* ---------- Views ---------- */

const view = (a: { image?: Types.ObjectId; _id?: Types.ObjectId; url: string; width: number; height: number; mimeType: string; size: number; originalName: string }) => ({
  id: String(a.image ?? a._id),
  url: displayUrl(a.url, 1600),
  thumbUrl: displayUrl(a.url, 720),
  width: a.width,
  height: a.height,
  mimeType: a.mimeType,
  size: a.size,
  name: a.originalName,
})
export const attachmentView = (a: Attachment) => view(a)
export type AttachmentView = ReturnType<typeof view>

/* ---------- Status and uploads ---------- */

export function imageStatus() {
  return {
    available: imageStorageConfigured(),
    maxBytes: MAX_IMAGE_BYTES,
    maxPerPost: MAX_POST_IMAGES,
    maxPerComment: MAX_COMMENT_IMAGES,
    types: imageMimeTypes,
  }
}

/** Deletes released images and abandoned uploads, a few at a time. */
export async function sweepImages(filter: Record<string, unknown> = {}, limit = 25) {
  const stale = await CommunityImageModel.find(
    { ...filter, attachedTo: null, $or: [{ releasedAt: { $ne: null } }, { createdAt: { $lt: new Date(Date.now() - PENDING_GRACE_MS) } }] },
    { publicId: 1 },
  )
    .limit(limit)
    .lean()
  for (const img of stale) if (await destroyImage(img.publicId)) await CommunityImageModel.deleteOne({ _id: img._id, attachedTo: null })
  return stale.length
}

export async function uploadImage(userId: Types.ObjectId, file: { buffer: Buffer; originalname?: string; size: number }) {
  if (!imageStorageConfigured()) throw new AppError(503, 'IMAGE_STORAGE_UNAVAILABLE', 'Image uploads aren’t set up on this CAIRN server yet.')
  const mimeType = detectCommunityImage(file.buffer)
  if (!mimeType) throw unsupported()
  await sweepImages({ user: userId })
  await sweepImages({}, 10)
  if ((await CommunityImageModel.countDocuments({ user: userId, attachedTo: null, releasedAt: null })) >= MAX_PENDING_PER_USER)
    throw new AppError(409, 'TOO_MANY_PENDING_IMAGES', 'You have many images waiting to be posted. Publish or remove some first.')
  let stored
  try {
    stored = await storeImage(file.buffer, mimeType)
  } catch (error) {
    if (error instanceof StorageError) throw new AppError(502, 'IMAGE_UPLOAD_FAILED', error.message)
    throw error
  }
  if (stored.width > MAX_DIMENSION || stored.height > MAX_DIMENSION) {
    await destroyImage(stored.publicId)
    throw new AppError(400, 'IMAGE_TOO_LARGE', `Images can be at most ${MAX_DIMENSION.toLocaleString()} pixels wide or tall.`, { image: 'This image is too large.' })
  }
  const record = await CommunityImageModel.create({
    user: userId,
    publicId: stored.publicId,
    url: stored.url,
    width: stored.width,
    height: stored.height,
    mimeType,
    size: file.size,
    originalName: safeName(file.originalname),
  })
  return view(record.toObject())
}

/** Removes one of the user's own uploads that is not on a post or reply yet. */
export async function discardUpload(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw new AppError(404, 'IMAGE_NOT_FOUND', 'That image could not be found.')
  const img = await CommunityImageModel.findOne({ _id: id, user: userId }).lean()
  if (!img) throw new AppError(404, 'IMAGE_NOT_FOUND', 'That image could not be found.')
  if (img.attachedTo) throw new AppError(409, 'IMAGE_ATTACHED', 'This image is on a published post or reply. Edit that to remove it.')
  if (await destroyImage(img.publicId)) await CommunityImageModel.deleteOne({ _id: img._id })
  else await CommunityImageModel.updateOne({ _id: img._id }, { $set: { releasedAt: new Date() } })
}

/* ---------- Attaching to posts and replies ---------- */

/**
 * Checks the image ids for a post or reply: each must be the author's own
 * upload, either unattached or already on this same item. Returns the
 * attachments in the order given.
 */
export async function resolveAttachments(userId: Types.ObjectId, ids: string[], max: number, target: { kind: 'post' | 'comment'; id: Types.ObjectId } | null) {
  const unique = [...new Set(ids)]
  if (unique.length > max) throw new AppError(400, 'VALIDATION_ERROR', `Attach up to ${max} images.`, { images: `Attach up to ${max} images.` })
  if (!unique.length) return []
  const missing = () => new AppError(400, 'VALIDATION_ERROR', 'One of the images could not be found. Remove it and upload it again.', { images: 'One of the images could not be found.' })
  if (unique.some((id) => !isValidObjectId(id))) throw missing()
  const found = await CommunityImageModel.find({ _id: { $in: unique }, user: userId, releasedAt: null }).lean()
  const usable = found.filter((img) => !img.attachedTo || (target && img.attachedTo.kind === target.kind && img.attachedTo.id.equals(target.id)))
  if (usable.length !== unique.length) throw missing()
  return unique.map((id) => {
    const img = usable.find((x) => String(x._id) === id)!
    return {
      image: img._id,
      url: img.url,
      publicId: img.publicId,
      width: img.width,
      height: img.height,
      mimeType: img.mimeType,
      size: img.size,
      originalName: img.originalName,
      uploadedAt: img.createdAt as Date,
    } satisfies Attachment
  })
}

/** Records which item now carries these images, and releases the ones it no longer does. */
export async function syncAttachments(target: { kind: 'post' | 'comment'; id: Types.ObjectId }, now: Attachment[], before: Array<Pick<Attachment, 'image'>> = []) {
  const keep = new Set(now.map((a) => String(a.image)))
  if (now.length) await CommunityImageModel.updateMany({ _id: { $in: now.map((a) => a.image) } }, { $set: { attachedTo: target } })
  const dropped = before.map((a) => a.image).filter((id) => !keep.has(String(id)))
  if (dropped.length) await releaseImages({ _id: { $in: dropped } })
}

/** Takes images off whatever carried them and deletes them from storage. */
export async function releaseImages(filter: Record<string, unknown>) {
  const result = await CommunityImageModel.updateMany(filter, { $set: { attachedTo: null, releasedAt: new Date() } })
  if (result.modifiedCount) await sweepImages({ releasedAt: { $ne: null } }, 50)
}

/** Images on posts or comments, by their ids. */
export const imagesOn = (kind: 'post' | 'comment', ids: Types.ObjectId[]) => ({ 'attachedTo.kind': kind, 'attachedTo.id': { $in: ids } })
