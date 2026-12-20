export type FieldErrors = Record<string, string>

/**
 * An error that is safe to show to the client. Anything else that reaches the
 * error handler is logged and answered with a generic 500.
 */
export class AppError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors?: FieldErrors

  constructor(status: number, code: string, message: string, fieldErrors?: FieldErrors) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export const unauthorized = (message = 'Please sign in to continue.') =>
  new AppError(401, 'UNAUTHENTICATED', message)

export const validationError = (fieldErrors: FieldErrors, message = 'Please check the highlighted fields.') =>
  new AppError(400, 'VALIDATION_ERROR', message, fieldErrors)
