import type { Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'

/**
 * Rate limits for the authentication endpoints, counted per client IP.
 * The default in-memory store suits a single server process; use a shared
 * store (e.g. Redis) when the API runs on several instances.
 */
function limiter(windowMinutes: number, limit: number, message: string, skipSuccessfulRequests = false) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message } })
    },
  })
}

export const loginLimiter = limiter(
  15,
  10,
  'Too many sign-in attempts. Please wait 15 minutes and try again.',
  true,
)

export const registerLimiter = limiter(60, 10, 'Too many accounts created from this network. Please try again later.')

export const passwordResetLimiter = limiter(
  15,
  5,
  'Too many password reset requests. Please wait 15 minutes and try again.',
)

/** Completing a reset needs a 256-bit token, so this only stops floods. */
export const resetCompletionLimiter = limiter(15, 10, 'Too many attempts. Please wait 15 minutes and try again.')

export const passwordChangeLimiter = limiter(15, 10, 'Too many attempts. Please wait 15 minutes and try again.')
