import { z } from 'zod'
import { imageIdsSchema, optionalLiveUrl, optionalRepoUrl, technologiesSchema } from '../projects/projects.schemas.js'

const blankToNull = (value: unknown) => (value === '' ? null : value)

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/, 'Use 3–30 lower-case letters, numbers or hyphens, starting and ending with a letter or number.')

export const settingsSchema = z
  .object({
    handle: z.preprocess(blankToNull, handleSchema.nullable()).optional(),
    visibility: z.enum(['private', 'public']).optional(),
    headline: z.string().trim().max(120).optional(),
    showLinks: z.boolean().optional(),
  })
  .strict()

const externalFields = {
  title: z.string().trim().min(3, 'The title needs at least 3 characters.').max(120),
  description: z.string().trim().min(30, 'The description needs at least 30 characters.').max(2000),
  repoUrl: optionalRepoUrl,
  liveUrl: optionalLiveUrl,
  technologies: technologiesSchema,
  images: imageIdsSchema,
}

export const createEntrySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('cairn'), submission: z.string().max(30) }).strict(),
  z.object({ kind: z.literal('external'), ...externalFields, technologies: technologiesSchema.default([]), images: imageIdsSchema.default([]) }).strict(),
])

export const entryPatchSchema = z
  .object({
    title: externalFields.title.optional(),
    description: externalFields.description.optional(),
    repoUrl: optionalRepoUrl,
    liveUrl: optionalLiveUrl,
    technologies: technologiesSchema.optional(),
    images: imageIdsSchema.optional(),
    visibility: z.enum(['private', 'public']).optional(),
    featured: z.boolean().optional(),
  })
  .strict()

export const orderSchema = z.object({ ids: z.array(z.string().max(30)).max(50) }).strict()
