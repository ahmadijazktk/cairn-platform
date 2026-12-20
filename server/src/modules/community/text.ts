import { z } from 'zod'

/*
 * User-written text is stored as plain text (with light Markdown) and is never
 * rendered as HTML: the client turns it into React elements and only links
 * http(s) addresses. Here it is normalised and checked for obvious abuse.
 */

// Control characters (except tab and newline), and invisible direction overrides used to disguise text.
const unsafeChars = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/g

export function cleanText(value: string) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(unsafeChars, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
}

const MAX_LINKS = 8
const linkPattern = /https?:\/\/|www\./gi

/** Rich text with a length range, a link limit (link spam) and no script-style links. */
export const richText = (min: number, max: number, label: string) =>
  z
    .string()
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(min, min > 1 ? `${label} needs at least ${min} characters.` : `Write ${label.toLowerCase()} first.`)
        .max(max, `${label} can be up to ${max.toLocaleString('en')} characters.`)
        .refine((v) => (v.match(linkPattern)?.length ?? 0) <= MAX_LINKS, `${label} can contain up to ${MAX_LINKS} links.`)
        .refine((v) => !/\]\(\s*(?:javascript|data|vbscript):/i.test(v), 'Links must start with http:// or https://.'),
    )

export const singleLine = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((v) => cleanText(v).replace(/\s+/g, ' '))
    .pipe(z.string().min(min, `${label} needs at least ${min} characters.`).max(max, `${label} can be up to ${max} characters.`))

/** Tags: lower-case words joined by hyphens, deduplicated, at most five. */
export const tagsSchema = z
  .array(z.string())
  .max(10)
  .transform((tags) => [...new Set(tags.map((t) => t.trim().toLowerCase().replace(/^#/, '').replace(/[\s_]+/g, '-')).filter(Boolean))])
  .pipe(z.array(z.string().regex(/^[a-z0-9][a-z0-9+#.-]{0,29}$/, 'Tags use letters, numbers and hyphens (up to 30 characters).')).max(5, 'Use up to five tags.'))

/** Normalised text used to spot the same post being sent twice. */
export const fingerprint = (title: string, body: string) => `${title}\n${body}`.toLowerCase().replace(/\s+/g, ' ').trim()
