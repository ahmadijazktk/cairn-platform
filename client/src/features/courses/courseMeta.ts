import { difficultyLabels, languageLabels, pricingLabels } from '@/features/resources/types'
import type { CourseSummary } from './types'

/** Modules, lessons, duration, level, price and (if not English) language, for one-line summaries. */
export const courseMeta = (course: CourseSummary) =>
  [
    `${course.moduleCount} module${course.moduleCount === 1 ? '' : 's'} · ${course.lessonCount} lesson${course.lessonCount === 1 ? '' : 's'}`,
    course.duration,
    difficultyLabels[course.difficulty],
    pricingLabels[course.pricing],
    course.language !== 'en' ? languageLabels[course.language] : null,
  ].filter(Boolean) as string[]
