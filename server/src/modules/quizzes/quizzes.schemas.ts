import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'
import { quizKinds, quizLevels } from '../../content/quizzes/types.js'
import { KEY } from '../resources/resources.schemas.js'

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional())

export const quizQuerySchema = z.object({
  q: optional(z.string().trim().max(100)),
  path: optional(z.enum(careerPathSlugs)),
  tech: optional(z.string().trim().max(60)),
  topic: optional(z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, 'Use career/topic.').max(160)),
  level: optional(z.enum(quizLevels)),
  kind: optional(z.enum(quizKinds)),
})

const answerSchema = z
  .object({
    questionKey: z.string().regex(KEY).max(100),
    selected: z.array(z.string().min(1).max(10)).max(6),
  })
  .strict()

/** The whole answer sheet: at most one entry per question. */
export const answersSchema = z.object({ answers: z.array(answerSchema).max(60) }).strict()
export const submitSchema = z.object({ answers: z.array(answerSchema).max(60).optional() }).strict()

export const historyQuerySchema = z.object({ quiz: optional(z.string().regex(KEY).max(100)) })
