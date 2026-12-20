/**
 * Checks run in the browser for instant feedback. The server applies the same
 * rules (server/src/modules/auth/auth.schemas.ts) and has the final say.
 */

export const passwordRules = [
  { id: 'length', label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { id: 'letter', label: 'A letter', test: (value: string) => /\p{L}/u.test(value) },
  { id: 'number', label: 'A number', test: (value: string) => /\p{N}/u.test(value) },
] as const

export function passwordError(password: string): string | undefined {
  if (!password) return 'Enter a password.'
  if (new TextEncoder().encode(password).length > 72) return 'Use 72 characters or fewer.'
  const failed = passwordRules.find((rule) => !rule.test(password))
  if (!failed) return undefined
  return failed.id === 'length' ? 'Use at least 8 characters.' : `Include at least ${failed.label.toLowerCase()}.`
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address.'
  return undefined
}

/** Drops entries without a message, so the result can be passed straight to `check`. */
export function collectErrors(errors: Record<string, string | undefined>) {
  return Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => Boolean(entry[1])))
}
