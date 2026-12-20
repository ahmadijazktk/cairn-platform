import type { Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { getAuth } from '../../middleware/auth.js'
import { serializeUser } from '../users/user.serializer.js'
import { deleteAvatar, saveAvatar } from './avatar.storage.js'
import { updateProfileSchema } from './profile.schemas.js'

/*
 * Every handler acts on the signed-in user from the session. No route takes a
 * user id, so one account can never read or change another's profile here.
 */

export function getMyProfile(req: Request, res: Response) {
  res.json({ user: serializeUser(getAuth(req).user) })
}

export async function updateMyProfile(req: Request, res: Response) {
  const { user } = getAuth(req)
  const changes = parse(updateProfileSchema, req.body)

  for (const [key, value] of Object.entries(changes)) {
    if (value !== undefined) user.set(`profile.${key}`, value)
  }
  await user.save()

  res.json({ user: serializeUser(user) })
}

export async function uploadMyAvatar(req: Request, res: Response) {
  const { user } = getAuth(req)
  if (!req.file) {
    throw new AppError(400, 'NO_FILE', 'Choose an image to upload.', { avatar: 'Choose an image to upload.' })
  }

  const previous = user.profile.avatarUrl
  user.profile.avatarUrl = await saveAvatar(user.id, req.file.buffer)
  await user.save()
  await deleteAvatar(previous)

  res.json({ user: serializeUser(user) })
}

export async function removeMyAvatar(req: Request, res: Response) {
  const { user } = getAuth(req)
  const previous = user.profile.avatarUrl
  user.profile.avatarUrl = null
  await user.save()
  await deleteAvatar(previous)

  res.json({ user: serializeUser(user) })
}
