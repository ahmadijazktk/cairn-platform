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

/** Quiz limits are counted per signed-in user (the routes run after requireAuth). */
function userLimiter(windowMinutes: number, limit: number, message: string) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req: Request) => `user:${String(req.auth?.user._id)}`,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message } })
    },
  })
}

export const quizStartLimiter = userLimiter(15, 60, 'Too many quizzes started. Please wait a few minutes and try again.')
export const quizSaveLimiter = userLimiter(5, 600, 'Answers are being saved too often. Please wait a moment.')
export const quizSubmitLimiter = userLimiter(15, 60, 'Too many submissions. Please wait a few minutes and try again.')

export const imageUploadLimiter = userLimiter(15, 30, 'Too many uploads. Please wait a few minutes and try again.')
export const projectWriteLimiter = userLimiter(15, 600, 'Too many changes in a short time. Please wait a moment.')

/** AI calls cost money: short bursts are capped here; daily totals are enforced by the AI usage service. */
export const aiMessageLimiter = userLimiter(1, 8, 'You’re sending messages very quickly. Please wait a moment.')
export const aiAssessmentLimiter = userLimiter(15, 10, 'Too many assessments submitted. Please wait a few minutes and try again.')
export const aiWriteLimiter = userLimiter(15, 300, 'Too many changes. Please wait a moment.')
/** Practice: generating spends AI quota, so bursts are tight; saving drafts is frequent and cheap. */
export const practiceGenerateLimiter = userLimiter(10, 5, 'You’re generating practice sets very quickly. Please wait a few minutes.')
export const practiceSubmitLimiter = userLimiter(1, 20, 'You’re submitting answers very quickly. Please wait a moment.')
export const practiceWriteLimiter = userLimiter(5, 600, 'Your work is being saved very often. Please wait a moment.')

/* Community: generous for normal use, tight enough to stop floods and spam. */
export const communityPostLimiter = userLimiter(15, 10, 'You are posting very quickly. Please wait a few minutes before publishing again.')
export const communityCommentLimiter = userLimiter(10, 30, 'You are replying very quickly. Please wait a few minutes.')
export const communityReactLimiter = userLimiter(15, 300, 'Too many reactions in a short time. Please wait a moment.')
export const communityFollowLimiter = userLimiter(15, 100, 'Too many follow changes in a short time. Please wait a moment.')
export const communityReportLimiter = userLimiter(60, 20, 'You have sent a lot of reports. Please wait before sending more.')
export const partnerLimiter = userLimiter(60, 40, 'Too many partner changes in a short time. Please wait a little.')

/** Staff tools: far above normal use, low enough to stop a runaway script or stolen session hammering the API. */
export const adminLimiter = userLimiter(15, 900, 'Too many admin requests in a short time. Please wait a moment.')
/** Account deletion needs the password, so this also slows password guessing through it. */
export const accountDeletionLimiter = userLimiter(60, 5, 'Too many attempts. Please wait an hour and try again.')
