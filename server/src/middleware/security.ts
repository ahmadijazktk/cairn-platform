import type { NextFunction, Request, Response } from 'express'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Cross-site request forgery defence alongside SameSite cookies: a request that
 * changes state must come from one of the allowed frontend origins. Browsers
 * always send Origin on such requests; tools like curl may omit it.
 */
export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next()

  const origin = req.get('origin')
  if (origin && !env.allowedOrigins.includes(origin)) {
    throw new AppError(403, 'FORBIDDEN_ORIGIN', 'This request did not come from CAIRN.')
  }
  next()
}
