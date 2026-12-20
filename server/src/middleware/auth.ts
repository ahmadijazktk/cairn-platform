import type { NextFunction, Request, Response } from 'express'
import { AppError, unauthorized } from '../lib/errors.js'
import { clearSessionCookie, readSessionCookie } from '../modules/auth/cookies.js'
import { resolveSession } from '../modules/auth/session.service.js'
import { type Permission, type Role, can } from '../modules/users/roles.js'
import type { UserDocument } from '../modules/users/user.model.js'

export interface AuthContext {
  user: UserDocument
  sessionId: string
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext
  }
}

/** Rejects the request with 401 unless it carries a valid, unrevoked session. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = readSessionCookie(req)
  const auth = token ? await resolveSession(token) : null

  if (!auth) {
    if (token) clearSessionCookie(res)
    throw unauthorized()
  }

  req.auth = auth
  next()
}

/**
 * Attaches the session when there is a valid one and carries on either way,
 * for public pages that show a signed-in user their own state.
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readSessionCookie(req)
  const auth = token ? await resolveSession(token) : null
  if (auth) req.auth = auth
  next()
}

/** The auth context set by `requireAuth`. Only call it in handlers behind that middleware. */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw unauthorized()
  return req.auth
}

const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have access to this area.')

/** Only the listed roles may continue. */
export function requireRole(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!allowed.includes(getAuth(req).user.role as Role)) throw forbidden()
    next()
  }
}

/** Only roles holding the permission may continue (see modules/users/roles.ts). */
export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!can(getAuth(req).user.role, permission)) throw forbidden()
    next()
  }
}
