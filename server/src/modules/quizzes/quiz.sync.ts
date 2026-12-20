import { createHash } from 'node:crypto'
import { careerContent } from '../../content/index.js'
import { quizContent } from '../../content/quizzes/index.js'
import type { QuizContent } from '../../content/quizzes/types.js'
import { validateQuizzes } from '../../content/quizzes/validateQuizzes.js'
import { toTopicRef } from '../resources/resource.sync.js'
import { QuizModel } from './quiz.model.js'

export interface QuizSyncReport {
  created: number
  updated: number
  unchanged: number
  adminOwned: number
  archived: number
}

const hashOf = (quiz: QuizContent, order: number) => createHash('sha256').update(JSON.stringify({ quiz, order })).digest('hex')

function titles() {
  const topics = new Map<string, string>()
  const stages = new Map<string, string>()
  for (const career of careerContent)
    for (const stage of career.roadmap.stages) {
      stages.set(`${career.slug}/${stage.key}`, stage.title)
      for (const topic of stage.topics) topics.set(`${career.slug}/${topic.key}`, topic.title)
    }
  return { topics, stages }
}

/**
 * Writes the authored quizzes in src/content/quizzes to MongoDB after checking
 * them against the roadmaps. Unchanged quizzes are skipped and admin-edited
 * ones are left alone. Attempts carry their own copy of the questions, so
 * updates never alter past results.
 */
export async function syncQuizzes(quizzes = quizContent): Promise<QuizSyncReport> {
  const problems = validateQuizzes(careerContent, quizzes)
  if (problems.length) throw new Error(`Quiz content is invalid:\n- ${problems.join('\n- ')}`)

  const names = titles()
  const report: QuizSyncReport = { created: 0, updated: 0, unchanged: 0, adminOwned: 0, archived: 0 }
  const existing = new Map((await QuizModel.find({}, { slug: 1, managedBy: 1, contentHash: 1 }).lean()).map((q) => [q.slug, q]))

  for (const [order, quiz] of quizzes.entries()) {
    const current = existing.get(quiz.slug)
    const contentHash = hashOf(quiz, order)
    if (current?.managedBy === 'admin') {
      report.adminOwned++
      continue
    }
    if (current?.contentHash === contentHash) {
      report.unchanged++
      continue
    }
    const topicOf = (ref: QuizContent['questions'][number]['topic']) => ({ ...toTopicRef(ref), title: names.topics.get(ref) ?? ref })
    const topics = [...new Set(quiz.questions.map((question) => question.topic))].map(topicOf)
    const stage = quiz.stage
      ? (() => {
          const [career, stageKey] = quiz.stage.split('/') as [string, string]
          return { career, stageKey, title: names.stages.get(quiz.stage) ?? stageKey }
        })()
      : null
    const fields = {
      title: quiz.title,
      description: quiz.description,
      kind: quiz.kind,
      careers: quiz.careers,
      technologies: quiz.technologies,
      stage,
      difficulty: quiz.difficulty,
      minutes: quiz.minutes,
      passingScore: quiz.passingScore,
      instructions: quiz.instructions ?? [],
      questions: quiz.questions.map((question) => ({
        key: question.key,
        type: question.type,
        prompt: question.prompt,
        code: question.code ?? null,
        options: question.options,
        answer: question.answer,
        explanation: question.explanation,
        difficulty: question.difficulty,
        topic: topicOf(question.topic),
      })),
      topics,
      order,
      contentHash,
      status: 'published',
      searchText: [quiz.title, quiz.description, ...quiz.technologies, ...topics.map((t) => t.title)].join(' ').toLowerCase(),
    }
    await QuizModel.updateOne(
      { slug: quiz.slug },
      { $set: fields, $setOnInsert: { slug: quiz.slug, managedBy: 'seed' } },
      { upsert: true, runValidators: true },
    )
    if (current) report.updated++
    else report.created++
  }

  const slugs = new Set(quizzes.map((q) => q.slug))
  const removed = [...existing.values()].filter((q) => q.managedBy === 'seed' && !slugs.has(q.slug)).map((q) => q.slug)
  if (removed.length) {
    const result = await QuizModel.updateMany({ slug: { $in: removed }, status: { $ne: 'archived' } }, { $set: { status: 'archived' } })
    report.archived = result.modifiedCount
  }
  return report
}

export function logQuizSync(report: QuizSyncReport) {
  if (report.created || report.updated || report.archived)
    console.info(`Quizzes synced: ${report.created} created, ${report.updated} updated, ${report.archived} archived`)
}
