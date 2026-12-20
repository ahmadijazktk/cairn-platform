import { topicIndex } from '../learning/validateLearning.js'
import type { CareerContent } from '../types.js'
import { questionTypes, quizKinds, quizLevels, type QuizContent } from './types.js'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Every problem with the quiz content; empty when it is safe to sync. */
export function validateQuizzes(careers: CareerContent[], quizzes: QuizContent[]): string[] {
  const problems: string[] = []
  const topics = topicIndex(careers)
  const careerSlugs = new Set(careers.map((career) => career.slug))
  const stages = new Set(careers.flatMap((career) => career.roadmap.stages.map((stage) => `${career.slug}/${stage.key}`)))

  const slugs = new Set<string>()
  for (const quiz of quizzes) {
    const at = `quiz ${quiz.slug}`
    if (!SLUG.test(quiz.slug)) problems.push(`${at}: slug must be kebab-case`)
    if (slugs.has(quiz.slug)) problems.push(`${at}: duplicate slug`)
    slugs.add(quiz.slug)
    if (quiz.title.trim().length < 3 || quiz.description.trim().length < 20) problems.push(`${at}: title or description too short`)
    if (!quizKinds.includes(quiz.kind)) problems.push(`${at}: unknown kind ${quiz.kind}`)
    if (!quizLevels.includes(quiz.difficulty)) problems.push(`${at}: unknown difficulty ${quiz.difficulty}`)
    if (quiz.careers.length === 0) problems.push(`${at}: needs at least one career`)
    for (const slug of quiz.careers) if (!careerSlugs.has(slug)) problems.push(`${at}: unknown career ${slug}`)
    if (quiz.technologies.length === 0) problems.push(`${at}: needs at least one technology`)
    if (!Number.isInteger(quiz.minutes) || quiz.minutes < 1 || quiz.minutes > 120) problems.push(`${at}: minutes must be 1–120`)
    if (!Number.isInteger(quiz.passingScore) || quiz.passingScore < 1 || quiz.passingScore > 100)
      problems.push(`${at}: passingScore must be 1–100`)
    if (quiz.kind === 'stage' && !quiz.stage) problems.push(`${at}: stage quizzes must name their stage`)
    if (quiz.stage && !stages.has(quiz.stage)) problems.push(`${at}: unknown stage ${quiz.stage}`)
    if (quiz.questions.length < 3 || quiz.questions.length > 50) problems.push(`${at}: needs 3–50 questions`)

    const keys = new Set<string>()
    for (const question of quiz.questions) {
      const qat = `${at} question ${question.key}`
      if (!SLUG.test(question.key)) problems.push(`${qat}: key must be kebab-case`)
      if (keys.has(question.key)) problems.push(`${qat}: duplicate key`)
      keys.add(question.key)
      if (!questionTypes.includes(question.type)) problems.push(`${qat}: unknown type ${question.type}`)
      if (!quizLevels.includes(question.difficulty)) problems.push(`${qat}: unknown difficulty`)
      if (!topics.has(question.topic)) problems.push(`${qat}: unknown roadmap topic ${question.topic}`)
      if (question.prompt.trim().length < 5) problems.push(`${qat}: prompt too short`)
      if (question.explanation.trim().length < 20) problems.push(`${qat}: explanation too short`)
      if (question.code && !question.code.source.trim()) problems.push(`${qat}: empty code snippet`)
      const options = question.options
      if (options.length < 2 || options.length > 6) problems.push(`${qat}: needs 2–6 options`)
      const optionKeys = new Set(options.map((option) => option.key))
      if (optionKeys.size !== options.length) problems.push(`${qat}: duplicate option keys`)
      const texts = new Set(options.map((option) => option.text.trim().toLowerCase()))
      if (texts.size !== options.length) problems.push(`${qat}: duplicate option text`)
      if (options.some((option) => !option.text.trim())) problems.push(`${qat}: empty option`)
      const answers = new Set(question.answer)
      if (answers.size !== question.answer.length) problems.push(`${qat}: answer listed twice`)
      for (const key of question.answer) if (!optionKeys.has(key)) problems.push(`${qat}: answer ${key} is not an option`)
      if (question.type === 'multiple') {
        if (answers.size < 1) problems.push(`${qat}: needs at least one correct option`)
        if (answers.size === options.length) problems.push(`${qat}: every option cannot be correct`)
      } else if (answers.size !== 1) problems.push(`${qat}: needs exactly one correct option`)
      if (question.type === 'true-false' && options.length !== 2) problems.push(`${qat}: true/false needs two options`)
    }
  }
  return problems
}
