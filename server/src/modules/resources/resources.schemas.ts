import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import {
  difficulties,
  languages,
  pricings,
  resourceCategories,
  resourceTypes,
} from '../../content/learning/types.js'
import { publicationStatuses } from './resource.model.js'

export const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const keySchema = z.string().regex(KEY, 'Use lower-case letters, numbers and hyphens.').max(100)

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(blankToUndefined, z.enum(values).optional())

const page = z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(1000).default(1))
const pageSize = z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).default(20))

export const resourceQuerySchema = z.object({
  q: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  path: optionalEnum(careerPathSlugs),
  tech: z.preprocess(blankToUndefined, z.string().trim().max(60).optional()),
  level: optionalEnum(difficulties),
  type: optionalEnum(resourceTypes),
  lang: optionalEnum(languages),
  price: optionalEnum(pricings),
  sort: z.preprocess(blankToUndefined, z.enum(['recommended', 'title', 'newest']).default('recommended')),
  page,
  pageSize,
})

export const courseQuerySchema = z.object({
  q: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  path: optionalEnum(careerPathSlugs),
  level: optionalEnum(difficulties),
  price: optionalEnum(pricings),
  page,
  pageSize,
})

/** An external link: https only, no credentials, sensible length. */
export const httpsUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((value) => {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.')
    } catch {
      return false
    }
  }, 'Enter a full https:// link.')

const topicRefSchema = z.object({ career: z.enum(careerPathSlugs), topicKey: keySchema }).strict()
const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const tags = z.array(text(1, 60)).max(20)

/*
 * Each input has a base shape without defaults. Zod applies defaults even to
 * optional fields, so patch schemas built from a defaulted shape would quietly
 * reset status, language or topics on every edit.
 */
const resourceFields = {
  title: text(2, 160),
  description: text(20, 600),
  url: httpsUrlSchema,
  imageUrl: httpsUrlSchema.nullable().optional(),
  provider: text(2, 120),
  type: z.enum(resourceTypes),
  category: z.enum(resourceCategories),
  difficulty: z.enum(difficulties),
  pricing: z.enum(pricings),
  language: z.enum(languages),
  duration: text(1, 80).nullable().optional(),
  technologies: tags.min(1, 'Add at least one technology.'),
  topics: z.array(topicRefSchema).min(1, 'Link the resource to at least one roadmap topic.').max(40),
  status: z.enum(publicationStatuses),
}

export const resourceInputSchema = z
  .object({
    ...resourceFields,
    slug: keySchema,
    language: resourceFields.language.default('en'),
    status: resourceFields.status.default('draft'),
  })
  .strict()

export const resourcePatchSchema = z
  .object(resourceFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' })

export const statusSchema = z.object({ status: z.enum(publicationStatuses) }).strict()

export const verifyBatchSchema = z
  .object({
    slugs: z.array(keySchema).min(1).max(50).optional(),
    /** Without slugs: check up to `limit` published resources, oldest check first. */
    limit: z.number().int().min(1).max(50).default(25),
  })
  .strict()

const lessonFields = {
  title: text(2, 160),
  url: httpsUrlSchema,
  summary: text(1, 400).nullable().optional(),
  topics: z.array(topicRefSchema).max(20),
}
const lessonInputSchema = z.object({ ...lessonFields, key: keySchema, topics: lessonFields.topics.default([]) }).strict()

const moduleFields = { title: text(2, 160), summary: text(1, 400).nullable().optional() }
const moduleInputSchema = z
  .object({ ...moduleFields, key: keySchema, lessons: z.array(lessonInputSchema).max(100).default([]) })
  .strict()

const courseFields = {
  title: text(2, 160),
  description: text(20, 800),
  provider: text(2, 120),
  arrangedBy: z.enum(['provider', 'cairn']),
  url: httpsUrlSchema,
  imageUrl: httpsUrlSchema.nullable().optional(),
  objectives: z.array(text(3, 200)).min(1).max(20),
  careers: z.array(z.enum(careerPathSlugs)).min(1).max(13),
  technologies: tags,
  difficulty: z.enum(difficulties),
  pricing: z.enum(pricings),
  language: z.enum(languages),
  duration: text(1, 80).nullable().optional(),
  status: z.enum(publicationStatuses),
}

export const courseInputSchema = z
  .object({
    ...courseFields,
    slug: keySchema,
    language: courseFields.language.default('en'),
    status: courseFields.status.default('draft'),
    modules: z.array(moduleInputSchema).max(50).default([]),
  })
  .strict()

export const coursePatchSchema = z
  .object({ ...courseFields, modules: z.array(moduleInputSchema).max(50) })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' })

export const moduleCreateSchema = moduleInputSchema
export const modulePatchSchema = z
  .object(moduleFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' })

export const lessonCreateSchema = lessonInputSchema
export const lessonPatchSchema = z
  .object(lessonFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' })
