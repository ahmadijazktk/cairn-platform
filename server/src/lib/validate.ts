import type { z } from 'zod'
import { type FieldErrors, validationError } from './errors.js'

/** Parses a request body with a Zod schema, turning failures into a 400 with per-field messages. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {})
  if (result.success) return result.data

  const fieldErrors: FieldErrors = {}
  for (const issue of result.error.issues) {
    const key = issue.path.length ? issue.path.join('.') : 'form'
    fieldErrors[key] ??= issue.message
  }
  throw validationError(fieldErrors)
}
