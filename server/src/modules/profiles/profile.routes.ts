import { Router } from 'express'
import multer from 'multer'
import { requireAuth } from '../../middleware/auth.js'
import { MAX_AVATAR_BYTES } from './avatar.storage.js'
import * as profile from './profile.controller.js'

/** Keeps the upload in memory so its bytes can be checked before anything is written. */
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1, fields: 0 },
}).single('avatar')

export const profileRouter = Router()

profileRouter.use(requireAuth)
profileRouter.get('/me', profile.getMyProfile)
profileRouter.patch('/me', profile.updateMyProfile)
profileRouter.put('/me/avatar', avatarUpload, profile.uploadMyAvatar)
profileRouter.delete('/me/avatar', profile.removeMyAvatar)
