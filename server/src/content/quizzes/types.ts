/**
 * CAIRN's quizzes, as authored in this folder. src/modules/quizzes/quiz.sync.ts
 * validates them against the roadmaps and writes them to MongoDB.
 *
 * Rules for authors:
 * - One clearly defensible answer (or answer set). No trick wording.
 * - Every question links to the roadmap topic it tests, and explains the
 *   concept rather than only naming the right option.
 * - Quiz slugs and question keys are stable identifiers: attempts refer to
 *   them. Change the wording freely, but never reuse a key for a different
 *   question. Past attempts keep their own copy of what was asked.
 */
import type { CareerPathSlug } from '../../config/catalog.js'
import type { Difficulty, TopicRef } from '../learning/types.js'

/** Built so new types (ordering, short answer, code output…) can be added with their own grading rule. */
export const questionTypes = ['single', 'multiple', 'true-false'] as const
export type QuestionType = (typeof questionTypes)[number]

export const quizKinds = ['topic', 'stage', 'technology', 'career', 'general'] as const
export type QuizKind = (typeof quizKinds)[number]

export const quizLevels = ['beginner', 'intermediate', 'advanced'] as const satisfies readonly Difficulty[]
export type QuizLevel = (typeof quizLevels)[number]

export interface QuestionOption {
  key: string
  text: string
}

export interface QuestionContent {
  key: string
  type: QuestionType
  prompt: string
  code?: { language: string; source: string }
  options: QuestionOption[]
  /** Option keys that are correct: exactly one for single and true-false, one or more for multiple. */
  answer: string[]
  explanation: string
  difficulty: QuizLevel
  topic: TopicRef
}

export interface QuizContent {
  slug: string
  title: string
  description: string
  kind: QuizKind
  careers: CareerPathSlug[]
  technologies: string[]
  /** For stage assessments: `career/stage-key`. */
  stage?: `${CareerPathSlug}/${string}`
  difficulty: QuizLevel
  minutes: number
  /** Percentage needed to pass. */
  passingScore: number
  instructions?: string[]
  questions: QuestionContent[]
}
