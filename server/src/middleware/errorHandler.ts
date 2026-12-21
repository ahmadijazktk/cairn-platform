import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { AppError } from '../lib/errors.js'

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'This endpoint does not exist.' } })
}

function hasStatus(error: unknown): error is { status: number; type?: string } {
  return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
}

/**
 * Every error leaves the API in one shape: { error: { code, message, fieldErrors? } }.
 * Unexpected errors are logged in full but answered with a generic message.
 */
/** Upload size limits by route, for the "too large" message. */
const uploadLimits: Array<[string, string, string]> = [
  ['/api/community/images', '4 MB', 'image'],
  ['/api/project-images', '3 MB', 'image'],
]

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, ...(error.fieldErrors && { fieldErrors: error.fieldErrors }) },
    })
    return
  }

  if (error instanceof multer.MulterError) {
    const [, limit, field] = uploadLimits.find(([prefix]) => req.originalUrl.startsWith(prefix)) ?? ['', '2 MB', 'avatar']
    const message = error.code === 'LIMIT_FILE_SIZE' ? `Choose an image smaller than ${limit}.` : 'The image could not be uploaded.'
    res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: { code: error.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR', message, fieldErrors: { [field]: message } } })
    return
  }

  // Malformed JSON or an oversized body, raised by express.json().
  if (hasStatus(error) && error.status >= 400 && error.status < 500) {
    const message = error.type === 'entity.too.large' ? 'The request is too large.' : 'The request could not be read.'
    res.status(error.status).json({ error: { code: 'BAD_REQUEST', message } })
    return
  }

  console.error(error)
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Something went wrong on our side. Please try again.' } })
}
