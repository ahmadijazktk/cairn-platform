import type { QuestionType } from '../../content/quizzes/types.js'

/**
 * How each question type is marked. A new question type adds its rule here
 * (and its input checks in checkSelection).
 */
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((key) => b.includes(key))

const graders: Record<QuestionType, (selected: string[], answer: string[]) => boolean> = {
  single: sameSet,
  'true-false': sameSet,
  // Every correct option and no incorrect one: no partial credit, so guessing every box never pays.
  multiple: sameSet,
}

export function isCorrect(type: QuestionType, selected: string[], answer: string[]) {
  return selected.length > 0 && graders[type](selected, answer)
}

/** Whether a learner's selection is well-formed for the question; returns a problem or null. */
export function checkSelection(type: QuestionType, selected: string[], optionKeys: string[]): string | null {
  if (new Set(selected).size !== selected.length) return 'An option was selected twice.'
  if (selected.some((key) => !optionKeys.includes(key))) return 'That option is not part of the question.'
  if (type !== 'multiple' && selected.length > 1) return 'Choose one option for this question.'
  return null
}

export function scoreOf(results: boolean[], passingScore: number) {
  const correct = results.filter(Boolean).length
  const total = results.length
  const percent = total ? Math.round((correct / total) * 100) : 0
  return { score: { correct, total, percent }, passed: percent >= passingScore }
}
