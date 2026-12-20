import { isValidObjectId } from 'mongoose'
import type { CareerPathSlug } from '../../config/catalog.js'
import { loadRoadmapForProgress } from '../careers/careers.service.js'
import { primarySummary } from '../careers/progress.service.js'
import { listEnrollments } from '../courses/courses.service.js'
import { ownProject, progressOf } from '../projects/projects.service.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { getAttemptReview, performance } from '../quizzes/quizzes.service.js'
import { ResourceModel, type ResourceRecord } from '../resources/resource.model.js'
import { resourcesForTopic, serializeResource } from '../resources/resources.service.js'
import type { UserDocument } from '../users/user.model.js'
import type { AssistantMode } from './assistant.models.js'

/**
 * Builds the CAIRN data the assistant sees for one message: only what the
 * mode and the conversation's context call for, only the learner's own
 * records, and never their name, email or other profile details.
 */

export interface ContextRefs {
  career: string | null
  topicKey: string | null
  projectSlug: string | null
  quizAttemptId: string | null
}

export interface RetrievedContext {
  /** Plain-text sections handed to the model as platform data. */
  sections: string[]
  /** Short labels shown to the learner: what the reply was based on. */
  used: string[]
}

const levelLabels: Record<string, string> = {
  new: 'new to tech',
  beginner: 'a beginner',
  intermediate: 'has built some projects',
  experienced: 'experienced',
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)
const bullet = (items: string[]) => items.map((i) => `- ${i}`).join('\n')
type Resource = ReturnType<typeof serializeResource>
const resourceLine = (r: Resource) => `- "${r.title}" (${r.type}, ${r.provider}, ${r.difficulty}, ${r.pricing}): ${r.url}`

async function safe<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work()
  } catch {
    // Missing or retired data simply means less context, never a failed reply.
    return null
  }
}

/** Library resources whose title or technologies mention words from the message. */
async function resourcesMatching(message: string, career: string | null, limit: number) {
  const terms = [...new Set(message.toLowerCase().match(/[a-z][a-z0-9.+#-]{2,}/g) ?? [])]
    .filter((t) => !stopWords.has(t))
    .slice(0, 10)
  if (terms.length === 0) return []
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const docs = await ResourceModel.find({ status: 'published', searchText: { $regex: terms.map(escape).join('|') } }).limit(200).lean<ResourceRecord[]>()
  const scored = docs
    .map((r) => {
      const title = `${r.title} ${r.technologies.join(' ')}`.toLowerCase()
      const hits = terms.filter((t) => title.includes(t)).length
      const onPath = career && r.topics.some((t) => t.career === career) ? 0.5 : 0
      return { r, score: hits + onPath }
    })
    .filter((x) => x.score >= 1)
    .sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((x) => serializeResource(x.r))
}

const stopWords = new Set(
  'the and for with that this what why how does can you are not but have from into your about explain help please give some when where which code error using use make like want need just also then than them they their there these those would could should will was were been being its it’s our out all any one two get got does did doing simple language understand questions question practice interview prepare'.split(' '),
)

export async function retrieveContext(user: UserDocument, refs: ContextRefs, mode: AssistantMode, message: string): Promise<RetrievedContext> {
  const sections: string[] = []
  const used: string[] = []
  const userId = user._id
  const career = (refs.career ?? user.profile.careerPath ?? null) as CareerPathSlug | null

  // The learner, in broad strokes: level and where they are on their primary roadmap.
  const summary = await safe(() => primarySummary(user))
  const about: string[] = []
  if (user.profile.experienceLevel) about.push(`Experience: ${levelLabels[user.profile.experienceLevel] ?? user.profile.experienceLevel}.`)
  if (summary) {
    const roadmap = await safe(() => loadRoadmapForProgress(summary.careerSlug as CareerPathSlug))
    about.push(`Primary career path: ${roadmap?.career.title ?? summary.careerSlug}. Roadmap progress: ${summary.overall.completed} of ${summary.overall.total} required topics.`)
    if (summary.currentStage?.title) about.push(`Current stage: ${summary.currentStage.title}.`)
    if (summary.resume?.title) about.push(`Next topic on their roadmap: ${summary.resume.title}.`)
    used.push('Your roadmap progress')
  }
  if (about.length) sections.push(`About the learner:\n${bullet(about)}`)

  // A roadmap topic: its CAIRN description and library resources.
  let topicKey = refs.topicKey
  if (!topicKey && (mode === 'practice' || mode === 'explain') && summary?.resume && (!refs.career || refs.career === summary.careerSlug)) topicKey = summary.resume.topicKey
  if (topicKey && career) {
    const loaded = await safe(() => loadRoadmapForProgress(career))
    const stage = loaded?.roadmap.stages.find((s) => s.topics.some((t) => t.key === topicKey))
    const topic = stage?.topics.find((t) => t.key === topicKey)
    if (loaded && stage && topic) {
      const resources = (await safe(() => resourcesForTopic(career, topic.key, 4))) ?? []
      sections.push(
        `Roadmap topic the learner is studying: "${topic.title}" (stage "${stage.title}", ${loaded.career.title} roadmap).\n` +
          `CAIRN's description: ${topic.summary}\nKey concepts: ${topic.concepts.join(', ')}.\nExpected outcome: ${topic.outcome}` +
          (resources.length ? `\nCAIRN library resources for this topic:\n${resources.map(resourceLine).join('\n')}` : ''),
      )
      used.push(`Roadmap topic: ${topic.title}`)
      if (resources.length) used.push(`${resources.length} CAIRN resource${resources.length === 1 ? '' : 's'}`)
    }
  }

  // A quiz attempt: the questions the learner got wrong, with CAIRN's explanations.
  if (refs.quizAttemptId && isValidObjectId(refs.quizAttemptId)) {
    const review = await safe(() => getAttemptReview(userId, refs.quizAttemptId!))
    if (review && review.attempt.status === 'submitted') {
      const wrong = review.attempt.questions.filter((q) => !q.isCorrect).slice(0, 6)
      const text = wrong.map((q, i) => {
        const optionText = (keys: string[]) => keys.map((k) => q.options.find((o) => o.key === k)?.text ?? k).join('; ') || 'no answer'
        return [
          `${i + 1}. Question (topic "${q.topic.title}"): ${clip(q.prompt, 500)}`,
          q.code ? `Code (${q.code.language}):\n${clip(q.code.source, 800)}` : '',
          `Learner answered: ${optionText(q.selected)}`,
          `Correct answer: ${optionText(q.answer ?? [])}`,
          q.explanation ? `CAIRN's explanation: ${clip(q.explanation, 600)}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      })
      sections.push(
        `Quiz attempt: "${review.attempt.quiz.title}", score ${review.attempt.score?.correct ?? 0}/${review.attempt.score?.total ?? 0}.` +
          (wrong.length ? `\nQuestions answered incorrectly:\n${text.join('\n\n')}` : '\nEvery question was answered correctly.'),
      )
      used.push(`Quiz attempt: ${review.attempt.quiz.title}`)
    }
  }

  // Weak topics from the learner's quiz history.
  if (mode === 'revision') {
    const perf = await safe(() => performance(userId))
    if (perf && perf.needsRevision.length) {
      const weak = perf.needsRevision.slice(0, 4)
      const resources = (await safe(() => resourcesForTopic(weak[0]!.career as CareerPathSlug, weak[0]!.topicKey, 3))) ?? []
      sections.push(
        `Topics where the learner's latest quiz answers were weakest:\n${bullet(weak.map((t) => `${t.title}: ${t.correct} of ${t.total} correct`))}` +
          (resources.length ? `\nCAIRN library resources for "${weak[0]!.title}":\n${resources.map(resourceLine).join('\n')}` : ''),
      )
      used.push('Your quiz results')
    } else if (perf) sections.push('The learner has no quiz results that point to weak topics yet.')
  }

  // A project: the brief and where the learner is in it. Never their submission.
  if (refs.projectSlug) {
    const own = await safe(() => ownProject(userId, refs.projectSlug!))
    if (own) {
      const { project, up } = own
      const progress = progressOf(project, up)
      const done = new Set(progress.completedTasks)
      const current = project.milestones.find((m) => m.tasks.some((t) => !done.has(t.key))) ?? project.milestones[project.milestones.length - 1]
      sections.push(
        `CAIRN project the learner is working on: "${project.title}" (${project.difficulty}). Status: ${up.status}, ${progress.completed} of ${progress.total} tasks done.\n` +
          `Problem: ${clip(project.problem, 500)}\nRequired features:\n${bullet(project.features)}\nTechnical requirements:\n${bullet(project.technicalRequirements)}\n` +
          `Suggested stack: ${project.stack.join('; ')}\n` +
          (current ? `Current milestone: "${current.title}". Tasks:\n${bullet(current.tasks.map((t) => `${done.has(t.key) ? '[done]' : '[to do]'} ${t.title}`))}` : ''),
      )
      used.push(`Project: ${project.title}`)
    }
  } else if (mode === 'project') {
    const active = await safe(() => UserProjectModel.find({ user: userId, status: { $in: ['in-progress', 'paused'] } }, { projectSlug: 1 }).limit(5).lean())
    if (active?.length) sections.push(`Projects the learner has in progress (CAIRN slugs): ${active.map((a) => a.projectSlug).join(', ')}.`)
  }

  // Courses the learner follows, when asking what to learn next.
  if (mode === 'recommend') {
    const enrollments = (await safe(() => listEnrollments(userId))) ?? []
    if (enrollments.length) {
      sections.push(`Courses the learner is enrolled in:\n${bullet(enrollments.slice(0, 5).map((e) => `"${e.course.title}" (${e.course.provider}): ${e.progress.completed} of ${e.progress.total} lessons`))}`)
      used.push('Your courses')
    }
  }

  // Library resources that mention what the learner asked about.
  if (['general', 'explain', 'recommend', 'code', 'debug'].includes(mode)) {
    const matches = (await safe(() => resourcesMatching(message, career, mode === 'recommend' ? 6 : 3))) ?? []
    if (matches.length) {
      sections.push(`CAIRN library resources that mention terms from the learner's message (suggest only if genuinely relevant):\n${matches.map(resourceLine).join('\n')}`)
      used.push('CAIRN resource library')
    }
  }

  return { sections, used: [...new Set(used)] }
}
