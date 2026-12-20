import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import {
  loginLimiter,
  passwordChangeLimiter,
  passwordResetLimiter,
  registerLimiter,
  resetCompletionLimiter,
} from '../../middleware/rateLimits.js'
import * as auth from './auth.controller.js'

export const authRouter = Router()

authRouter.post('/register', registerLimiter, auth.register)
authRouter.post('/login', loginLimiter, auth.login)
authRouter.post('/logout', auth.logout)
authRouter.get('/me', requireAuth, auth.me)
authRouter.post('/forgot-password', passwordResetLimiter, auth.forgotPassword)
authRouter.post('/reset-password', resetCompletionLimiter, auth.completePasswordReset)
authRouter.post('/change-password', requireAuth, passwordChangeLimiter, auth.updatePassword)
