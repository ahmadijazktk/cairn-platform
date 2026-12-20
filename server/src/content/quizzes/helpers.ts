import type { CareerPathSlug } from '../../config/catalog.js'
import { career, type CareerAlias } from '../learning/helpers.js'
import type { TopicRef } from '../learning/types.js'
import type { QuestionContent, QuizContent, QuizLevel } from './types.js'

export { career }

/** One topic reference: `t('fe', 'flexbox')`. */
export const t = (alias: CareerAlias, topicKey: string) => `${career(alias)}/${topicKey}` as TopicRef

type Extra = { code?: QuestionContent['code']; difficulty?: QuizLevel }
const letters = 'abcdefgh'
const opts = (texts: string[]) => texts.map((text, i) => ({ key: letters[i], text }))

/**
 * Question builders. Options are written in display order; answers are given
 * by position (0-based) and stored as option keys (a, b, c…).
 */
export const q = {
  single: (key: string, topic: TopicRef, prompt: string, options: string[], answer: number, explanation: string, extra: Extra = {}) =>
    ({ key, type: 'single', topic, prompt, options: opts(options), answer: [letters[answer]], explanation, ...extra }) as Draft,
  multiple: (key: string, topic: TopicRef, prompt: string, options: string[], answers: number[], explanation: string, extra: Extra = {}) =>
    ({ key, type: 'multiple', topic, prompt, options: opts(options), answer: answers.map((i) => letters[i]), explanation, ...extra }) as Draft,
  truth: (key: string, topic: TopicRef, prompt: string, answer: boolean, explanation: string, extra: Extra = {}) =>
    ({
      key,
      type: 'true-false',
      topic,
      prompt,
      options: [
        { key: 'true', text: 'True' },
        { key: 'false', text: 'False' },
      ],
      answer: [answer ? 'true' : 'false'],
      explanation,
      ...extra,
    }) as Draft,
}

type Draft = Omit<QuestionContent, 'difficulty'> & { difficulty?: QuizLevel }

const defaultInstructions = [
  'Answer every question; you can move back and forth and change answers until you submit.',
  'Questions marked “Select all that apply” can have more than one correct option.',
  'There is no time limit. Your answers are saved as you go, so you can come back later.',
  'After you submit you’ll see explanations for every question and what to revise.',
]

/** A quiz whose questions default to the quiz's difficulty. */
export function defineQuiz(quiz: Omit<QuizContent, 'questions' | 'careers' | 'passingScore' | 'instructions'> & {
  careers: CareerAlias[]
  passingScore?: number
  instructions?: string[]
  questions: Draft[]
}): QuizContent {
  return {
    ...quiz,
    careers: quiz.careers.map(career) as CareerPathSlug[],
    passingScore: quiz.passingScore ?? 70,
    instructions: quiz.instructions ?? defaultInstructions,
    questions: quiz.questions.map((question) => ({ ...question, difficulty: question.difficulty ?? quiz.difficulty })),
  }
}
