import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { projectLevels } from '../../content/projects/types.js'
import { publicUrlSchema, repoUrlSchema } from '../../lib/urls.js'
import { projectStatuses } from './userProject.model.js'

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional())
const blankToNull = (value: unknown) => (value === '' ? null : value)

export const projectQuerySchema = z.object({
  q: optional(z.string().trim().max(100)),
  path: optional(z.enum(careerPathSlugs)),
  level: optional(z.enum(projectLevels)),
  tech: optional(z.string().trim().max(60)),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(1000).default(1)),
  pageSize: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).default(20)),
})

export const workspaceSchema = z.object({ start: z.boolean().default(false) }).strict()
export const statusSchema = z.object({ status: z.enum(projectStatuses) }).strict()

const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} needs at least ${min} characters.`).max(max, `${label} can be up to ${max} characters.`)
export const technologiesSchema = z.array(z.string().trim().min(1).max(40)).max(20, 'List up to 20 technologies.')
export const imageIdsSchema = z.array(z.string().max(30)).max(6, 'Add up to 6 screenshots.')
export const optionalRepoUrl = z.preprocess(blankToNull, repoUrlSchema.nullable().optional())
export const optionalLiveUrl = z.preprocess(blankToNull, publicUrlSchema.nullable().optional())

export const submissionSchema = z
  .object({
    repoUrl: optionalRepoUrl,
    liveUrl: optionalLiveUrl,
    description: text(30, 2000, 'The description'),
    technologies: technologiesSchema.default([]),
    images: imageIdsSchema.default([]),
    learned: text(20, 2000, 'What you learned'),
    challenges: z.string().trim().max(2000).default(''),
  })
  .strict()
