import path from 'node:path'
import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { AvatarModel } from './avatar.model.js'

/**
 * Profile pictures are stored in MongoDB and served from /api/avatars/:id, so
 * they work on any host. The rest of the app only sees the returned URL.
 *
 * Pictures uploaded before this change were written to disk under /uploads;
 * that folder is still served so those URLs keep working where the disk does.
 */
export const UPLOADS_DIR = path.resolve('uploads')
const PUBLIC_PREFIX = '/api/avatars/'
const LEGACY_PREFIX = '/uploads/avatars/'

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export const imageContentTypes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const

/** Identify the image from its first bytes rather than trusting the browser's MIME type. */
export function detectImageType(buffer: Buffer): keyof typeof imageContentTypes | null {
  if (buffer.length < 12) return null
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}

export async function saveAvatar(userId: string, buffer: Buffer) {
  const type = detectImageType(buffer)
  if (!type) {
    throw new AppError(400, 'UNSUPPORTED_IMAGE', 'Use a JPG, PNG or WebP image.', {
      avatar: 'Use a JPG, PNG or WebP image.',
    })
  }
  const avatar = await AvatarModel.create({ user: userId, contentType: imageContentTypes[type], data: buffer, size: buffer.length })
  return `${PUBLIC_PREFIX}${avatar.id}`
}

/** Removes a previously stored avatar. Ignores URLs this module did not create. */
export async function deleteAvatar(url: string | null | undefined) {
  if (url?.startsWith(PUBLIC_PREFIX)) {
    const id = url.slice(PUBLIC_PREFIX.length)
    if (isValidObjectId(id)) await AvatarModel.deleteOne({ _id: new Types.ObjectId(id) })
    return
  }
  if (url?.startsWith(LEGACY_PREFIX)) {
    const fileName = url.slice(LEGACY_PREFIX.length)
    if (!/^[a-f0-9]{24}-[a-f0-9]{16}\.(png|jpg|webp)$/.test(fileName)) return
    const { unlink } = await import('node:fs/promises')
    await unlink(path.join(UPLOADS_DIR, 'avatars', fileName)).catch(() => undefined)
  }
}

/** The stored image for an avatar URL id, or null. */
export async function loadAvatar(id: string) {
  if (!isValidObjectId(id)) return null
  return AvatarModel.findById(id, { contentType: 1, data: 1 }).lean()
}
