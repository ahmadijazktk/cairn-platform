import type { Request, Response } from 'express'
import { emailDeliveryEnabled } from '../../lib/mailer.js'
import { parse } from '../../lib/validate.js'
import { getAuth } from '../../middleware/auth.js'
import { serializeUser } from '../users/user.serializer.js'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js'
import { authenticate, changePassword, registerUser, requestPasswordReset, resetPassword } from './auth.service.js'
import { clearSessionCookie, readSessionCookie, setSessionCookie } from './cookies.js'
import { createSession, revokeSession, sessionIdFromToken } from './session.service.js'

async function startSession(req: Request, res: Response, userId: string) {
  const { token, expiresAt } = await createSession(userId, req.get('user-agent'))
  setSessionCookie(res, token, expiresAt)
}

export async function register(req: Request, res: Response) {
  const user = await registerUser(parse(registerSchema, req.body))
  await startSession(req, res, user.id)
  res.status(201).json({ user: serializeUser(user) })
}

export async function login(req: Request, res: Response) {
  const user = await authenticate(parse(loginSchema, req.body))
  await startSession(req, res, user.id)
  res.json({ user: serializeUser(user) })
}

/** Ends this browser's session. Safe to call when already signed out. */
export async function logout(req: Request, res: Response) {
  const token = readSessionCookie(req)
  const sessionId = token ? sessionIdFromToken(token) : null
  if (sessionId) await revokeSession(sessionId)
  clearSessionCookie(res)
  res.status(204).end()
}

export function me(req: Request, res: Response) {
  res.json({ user: serializeUser(getAuth(req).user) })
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = parse(forgotPasswordSchema, req.body)
  await requestPasswordReset(email)
  // Same answer for every address. `emailDelivery` describes the server, not the account.
  res.json({
    message: 'If an account exists for that email, a reset link is on its way.',
    emailDelivery: emailDeliveryEnabled ? 'enabled' : 'disabled',
  })
}

export async function completePasswordReset(req: Request, res: Response) {
  const { token, password } = parse(resetPasswordSchema, req.body)
  await resetPassword(token, password)
  clearSessionCookie(res)
  res.json({ message: 'Your password has been changed. Sign in with your new password.' })
}

export async function updatePassword(req: Request, res: Response) {
  const { user, sessionId } = getAuth(req)
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body)
  await changePassword(user.id, sessionId, currentPassword, newPassword)
  res.json({ message: 'Your password has been changed. Other devices have been signed out.' })
}
