import { type Request, type Response, Router } from 'express'
import { AppError } from '../../lib/errors.js'
import { loadAvatar } from './avatar.storage.js'

/**
 * Serves profile pictures. Each upload gets a new id, so a URL's image never
 * changes and browsers may cache it for good.
 */
export const avatarsRouter = Router()

avatarsRouter.get('/:id', async (req: Request, res: Response) => {
  const avatar = await loadAvatar(String(req.params.id))
  if (!avatar) throw new AppError(404, 'NOT_FOUND', 'That image does not exist.')
  res.set({
    'Content-Type': avatar.contentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Security-Policy': "default-src 'none'",
  })
  // A lean query returns the bytes as a BSON Binary; .buffer holds them.
  res.send(Buffer.from(avatar.data.buffer))
})
