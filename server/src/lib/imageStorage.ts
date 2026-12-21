import { createHash, randomBytes } from 'node:crypto'

/**
 * Image storage on Cloudinary (https://cloudinary.com), through its signed
 * REST API: no SDK. Images never go into MongoDB; only their metadata does.
 *
 * Configure with CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
 * (shown on the Cloudinary dashboard), or the three CLOUDINARY_CLOUD_NAME,
 * CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Without them, uploads are
 * switched off and the app says so.
 *
 * CLOUDINARY_API_BASE exists only so tests can use a local stand-in.
 */

interface StorageConfig {
  cloud: string
  key: string
  secret: string
  base: string
}

export function storageConfig(): StorageConfig | null {
  const base = (process.env.CLOUDINARY_API_BASE || 'https://api.cloudinary.com').replace(/\/$/, '')
  const url = process.env.CLOUDINARY_URL?.trim()
  if (url) {
    const m = /^cloudinary:\/\/([^:]+):([^@]+)@([\w-]+)$/.exec(url)
    return m ? { key: decodeURIComponent(m[1]!), secret: decodeURIComponent(m[2]!), cloud: m[3]!, base } : null
  }
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim()
  const key = process.env.CLOUDINARY_API_KEY?.trim()
  const secret = process.env.CLOUDINARY_API_SECRET?.trim()
  return cloud && key && secret && /^[\w-]+$/.test(cloud) ? { cloud, key, secret, base } : null
}

export const imageStorageConfigured = () => storageConfig() !== null

export class StorageError extends Error {}

/** Cloudinary's request signature: the sorted parameters plus the secret, SHA-1. */
export function sign(params: Record<string, string | number>, secret: string) {
  const text = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return createHash('sha1').update(text + secret).digest('hex')
}

export interface StoredImage {
  publicId: string
  url: string
  width: number
  height: number
  format: string
  bytes: number
}

const FOLDER = 'cairn/community'

/** Uploads one image under a random name. Returns what Cloudinary stored. */
export async function storeImage(buffer: Buffer, mimeType: string): Promise<StoredImage> {
  const config = storageConfig()
  if (!config) throw new StorageError('Image storage is not configured.')
  // The incoming transformation makes Cloudinary store a re-encoded copy, so the
  // stored original carries no EXIF data (camera, GPS location) either.
  const params = { folder: FOLDER, public_id: randomBytes(12).toString('hex'), timestamp: Math.floor(Date.now() / 1000), overwrite: 'false', transformation: 'c_limit,w_4096,h_4096' }
  const form = new FormData()
  form.set('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), 'image')
  for (const [k, v] of Object.entries(params)) form.set(k, String(v))
  form.set('api_key', config.key)
  form.set('signature', sign(params, config.secret))
  let res: Response
  try {
    res = await fetch(`${config.base}/v1_1/${config.cloud}/image/upload`, { method: 'POST', body: form, signal: AbortSignal.timeout(25_000) })
  } catch {
    throw new StorageError('The image storage service could not be reached.')
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok || !body || typeof body.public_id !== 'string' || typeof body.secure_url !== 'string') {
    const message = (body?.error as { message?: string } | undefined)?.message ?? `status ${res.status}`
    // Logged without the request, which carries the signature.
    console.warn(`[images] upload rejected: ${String(message).slice(0, 200)}`)
    throw new StorageError(res.status === 400 ? 'The image could not be processed. Try a different file.' : 'The image could not be stored. Please try again.')
  }
  return {
    publicId: body.public_id,
    url: body.secure_url,
    width: Number(body.width) || 0,
    height: Number(body.height) || 0,
    format: String(body.format ?? ''),
    bytes: Number(body.bytes) || buffer.length,
  }
}

/** Deletes a stored image and purges cached copies. True when it is gone. */
export async function destroyImage(publicId: string) {
  const config = storageConfig()
  if (!config) return false
  const params = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000), invalidate: 'true' }
  const form = new FormData()
  for (const [k, v] of Object.entries(params)) form.set(k, String(v))
  form.set('api_key', config.key)
  form.set('signature', sign(params, config.secret))
  try {
    const res = await fetch(`${config.base}/v1_1/${config.cloud}/image/destroy`, { method: 'POST', body: form, signal: AbortSignal.timeout(15_000) })
    const body = (await res.json().catch(() => null)) as { result?: string } | null
    return res.ok && (body?.result === 'ok' || body?.result === 'not found')
  } catch {
    return false
  }
}

/**
 * A delivery URL for display: resized to fit within `size` pixels, in the
 * best format for the browser. Transformed copies carry no EXIF metadata
 * (such as camera GPS), unlike the original.
 */
export function displayUrl(url: string, size: number) {
  const i = url.indexOf('/upload/')
  if (i < 0) return url
  return `${url.slice(0, i + 8)}c_limit,w_${size},h_${size},f_auto,q_auto/${url.slice(i + 8)}`
}
