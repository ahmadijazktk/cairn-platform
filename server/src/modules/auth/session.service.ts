import jwt from 'jsonwebtoken'
import { isValidObjectId } from 'mongoose'
import { env } from '../../config/env.js'
import { UserModel } from '../users/user.model.js'
import { SessionModel } from './session.model.js'

const ISSUER = 'cairn'
const LAST_SEEN_INTERVAL_MS = 60 * 60 * 1000

interface TokenClaims {
  sub: string
  sid: string
}

export async function createSession(userId: string, userAgent = '') {
  const expiresAt = new Date(Date.now() + env.sessionTtlMs)
  const session = await SessionModel.create({ user: userId, expiresAt, userAgent: userAgent.slice(0, 300) })

  const token = jwt.sign({ sid: session.id }, env.jwtSecret, {
    algorithm: 'HS256',
    issuer: ISSUER,
    subject: userId,
    expiresIn: Math.floor(env.sessionTtlMs / 1000),
  })

  return { token, expiresAt }
}

function readToken(token: string): TokenClaims | null {
  try {
    const claims = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER })
    if (typeof claims !== 'object' || typeof claims.sub !== 'string' || typeof claims.sid !== 'string') return null
    if (!isValidObjectId(claims.sub) || !isValidObjectId(claims.sid)) return null
    return { sub: claims.sub, sid: claims.sid }
  } catch {
    return null
  }
}

/**
 * Returns the signed-in user for a session token, or null when the token is
 * invalid, the session was revoked or expired, or the account is not active.
 */
export async function resolveSession(token: string) {
  const claims = readToken(token)
  if (!claims) return null

  const session = await SessionModel.findById(claims.sid)
  if (!session || session.expiresAt <= new Date() || String(session.user) !== claims.sub) return null

  const user = await UserModel.findById(claims.sub)
  if (!user || user.status !== 'active') return null

  if (Date.now() - session.lastSeenAt.getTime() > LAST_SEEN_INTERVAL_MS) {
    await SessionModel.updateOne({ _id: session._id }, { lastSeenAt: new Date() })
  }

  return { user, sessionId: session.id as string }
}

/** The session id inside a token, without requiring the session to still exist. */
export function sessionIdFromToken(token: string) {
  return readToken(token)?.sid ?? null
}

export async function revokeSession(sessionId: string) {
  await SessionModel.deleteOne({ _id: sessionId })
}

/** Signs a user out everywhere, optionally keeping the session that made the request. */
export async function revokeUserSessions(userId: string, exceptSessionId?: string) {
  await SessionModel.deleteMany({
    user: userId,
    ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}),
  })
}
