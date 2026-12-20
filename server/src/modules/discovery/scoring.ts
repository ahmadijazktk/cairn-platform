import { type CareerPathSlug, careerPathSlugs } from '../../config/catalog.js'
import { allQuestions, type Question, questionByKey } from '../../content/discovery/questionnaire.js'

export type Answers = Record<string, string | string[]>
export type Band = 'strong' | 'good' | 'possible'

/**
 * Checks answers against the questionnaire. Drafts may be incomplete;
 * `complete` also requires every required question. Returns per-question errors.
 */
export function validateAnswers(input: unknown, complete: boolean): { answers: Answers; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const answers: Answers = {}
  const raw = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {}

  for (const [key, value] of Object.entries(raw)) {
    const question = questionByKey.get(key)
    if (!question) {
      errors[key] = 'This is not part of the assessment.'
      continue
    }
    const problem = checkOne(question, value)
    if (problem) errors[key] = problem
    else if (value !== undefined && value !== null) answers[key] = question.type === 'text' ? String(value).trim() : (value as string | string[])
  }
  if (complete)
    for (const question of allQuestions)
      if (question.required && !errors[question.key] && isEmpty(answers[question.key])) errors[question.key] = 'Please answer this question.'
  return { answers, errors }
}

const isEmpty = (value: string | string[] | undefined) => value === undefined || value.length === 0

function checkOne(question: Question, value: unknown): string | null {
  const values = new Set(question.options.map((o) => o.value))
  if (question.type === 'text') {
    if (typeof value !== 'string') return 'Please enter text.'
    if (value.trim().length > (question.maxLength ?? 300)) return `Keep this under ${question.maxLength ?? 300} characters.`
    return null
  }
  if (question.type === 'single') {
    if (value === '' ) return null
    return typeof value === 'string' && values.has(value) ? null : 'Choose one of the options.'
  }
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string' || !values.has(v))) return 'Choose from the options.'
  if (new Set(value).size !== value.length) return 'Each option can be chosen once.'
  if (question.max !== undefined && value.length > question.max) return `Choose up to ${question.max}.`
  if (value.length > 0 && question.min !== undefined && value.length < question.min) return `Choose at least ${question.min}.`
  return null
}

const selected = (answers: Answers, key: string) => {
  const v = answers[key]
  return v === undefined ? [] : Array.isArray(v) ? v : v ? [v] : []
}

/** The option labels a learner chose for a question. */
export function labelsFor(answers: Answers, key: string) {
  const question = questionByKey.get(key)
  if (!question) return []
  if (question.type === 'text') return answers[key] ? [String(answers[key])] : []
  return selected(answers, key).flatMap((value) => question.options.find((o) => o.value === value)?.label ?? [])
}

/** Every answered question as readable text, for the results page and the AI prompt. */
export function answerSummary(answers: Answers) {
  return allQuestions.flatMap((q) => {
    const labels = labelsFor(answers, q.key)
    return labels.length ? [{ question: q.prompt, answer: labels.join('; '), key: q.key }] : []
  })
}

export interface Evidence {
  questionKey: string
  label: string
  weight: number
}

export interface CareerScore {
  career: CareerPathSlug
  raw: number
  /** Relative to the best match (100), only meaningful within one assessment. */
  score: number
  band: Band
  evidence: Evidence[]
}

/**
 * Adds up the weights of the chosen options for every career. Beginners get a
 * small nudge away from the most demanding paths (difficulty 3), which is
 * mentioned as a challenge rather than hidden.
 */
export function scoreCareers(answers: Answers, difficulty: Partial<Record<CareerPathSlug, number>>): CareerScore[] {
  const totals = new Map<CareerPathSlug, { raw: number; evidence: Evidence[] }>(careerPathSlugs.map((c) => [c, { raw: 0, evidence: [] }]))
  for (const question of allQuestions) {
    if (question.type === 'text') continue
    for (const value of selected(answers, question.key)) {
      const option = question.options.find((o) => o.value === value)
      if (!option) continue
      for (const [career, weight] of Object.entries(option.weights) as Array<[CareerPathSlug, number]>) {
        const entry = totals.get(career)!
        entry.raw += weight
        entry.evidence.push({ questionKey: question.key, label: option.label, weight })
      }
    }
  }
  const newcomer = ['beginner', 'some-programming'].includes(String(answers.experience ?? ''))
  if (newcomer) for (const [career, d] of Object.entries(difficulty)) if (d === 3) totals.get(career as CareerPathSlug)!.raw -= 1

  const order = new Map(careerPathSlugs.map((c, i) => [c, i]))
  const ranked = [...totals.entries()].sort((a, b) => b[1].raw - a[1].raw || order.get(a[0])! - order.get(b[0])!)
  const top = Math.max(ranked[0]![1].raw, 1)
  return ranked.map(([career, { raw, evidence }]) => {
    const ratio = Math.max(raw, 0) / top
    return {
      career,
      raw,
      score: Math.round(ratio * 100),
      band: ratio >= 0.85 ? 'strong' : ratio >= 0.6 ? 'good' : 'possible',
      evidence: evidence.sort((a, b) => b.weight - a.weight),
    }
  })
}
