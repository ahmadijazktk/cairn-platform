import { routes } from '@/config/site'
import type { QuizKind, QuizLevel, QuizTopic } from './types'

export const levelLabels: Record<QuizLevel, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
export const kindLabels: Record<QuizKind, string> = {
  topic: 'Topic quiz',
  stage: 'Stage check',
  technology: 'Technology',
  career: 'Career foundations',
  general: 'General',
}

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso))

/** The roadmap, opened at one topic. */
export const topicLink = (topic: Pick<QuizTopic, 'career' | 'topicKey'>) => `${routes.roadmapFor(topic.career)}?topic=${encodeURIComponent(topic.topicKey)}`
