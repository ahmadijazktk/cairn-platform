import { randomBytes } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { AppError } from '../../lib/errors.js'

/**
 * Profile pictures are kept on the server's disk and served from /uploads.
 * To move them to object storage (S3, R2, Cloudinary) later, replace these two
 * functions; the rest of the app only sees the returned URL.
 */
export const UPLOADS_DIR = path.resolve('uploads')
const AVATAR_DIR = path.join(UPLOADS_DIR, 'avatars')
const PUBLIC_PREFIX = '/uploads/avatars/'

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

/** Identify the image from its first bytes rather than trusting the browser's MIME type. */
function detectImageType(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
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

  await mkdir(AVATAR_DIR, { recursive: true })
  const fileName = `${userId}-${randomBytes(8).toString('hex')}.${type}`
  await writeFile(path.join(AVATAR_DIR, fileName), buffer)
  return `${PUBLIC_PREFIX}${fileName}`
}

/** Removes a previously stored avatar. Ignores URLs this module did not create. */
export async function deleteAvatar(url: string | null | undefined) {
  if (!url?.startsWith(PUBLIC_PREFIX)) return
  const fileName = url.slice(PUBLIC_PREFIX.length)
  if (!/^[a-f0-9]{24}-[a-f0-9]{16}\.(png|jpg|webp)$/.test(fileName)) return
  await unlink(path.join(AVATAR_DIR, fileName)).catch(() => undefined)
}
