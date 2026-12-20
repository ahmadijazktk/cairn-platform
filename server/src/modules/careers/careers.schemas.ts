import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { startingLevels, weeklyPaces } from './careerProgress.model.js'

export const slugSchema = z.enum(careerPathSlugs, { error: 'We couldn’t find that career path.' })

export const topicKeySchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'That topic is not part of this roadmap.')
  .max(80)

export const selectPrimarySchema = z
  .object({ slug: z.union([slugSchema, z.null()]) })
  .strict()

export const preferencesSchema = z
  .object({
    startingLevel: z.enum(startingLevels, { error: 'Choose a starting level from the list.' }).nullable().optional(),
    weeklyPace: z.enum(weeklyPaces, { error: 'Choose a weekly pace from the list.' }).nullable().optional(),
  })
  .strict()
  .refine((value) => value.startingLevel !== undefined || value.weeklyPace !== undefined, {
    message: 'Nothing to update.',
  })
