import type { CookieOptions, Request, Response } from 'express'
import { env } from '../../config/env.js'

/**
 * Over HTTPS the "__Host-" prefix makes browsers refuse the cookie unless it is
 * Secure, has Path=/ and no Domain, so it cannot be set by a subdomain.
 */
export const SESSION_COOKIE = env.cookie.secure ? '__Host-cairn_session' : 'cairn_session'

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    path: '/',
  }
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE, token, { ...baseOptions(), expires: expiresAt })
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, baseOptions())
}

export function readSessionCookie(req: Request): string | null {
  const value: unknown = req.cookies?.[SESSION_COOKIE]
  return typeof value === 'string' && value.length > 0 ? value : null
}
