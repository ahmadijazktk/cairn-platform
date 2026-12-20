import type { PostType, ReactionKind, ReportReason } from './types'

export const postTypeMeta: Record<PostType, { label: string; noun: string; hint: string }> = {
  discussion: { label: 'Discussion', noun: 'discussion', hint: 'Start a conversation about a topic, tool or approach.' },
  question: { label: 'Question', noun: 'question', hint: 'Ask for help. Include what you tried and any error messages.' },
  showcase: { label: 'Project showcase', noun: 'project', hint: 'Share something you built and what you learned.' },
  update: { label: 'Learning update', noun: 'update', hint: 'Share progress, a milestone or something that clicked.' },
  advice: { label: 'Career advice', noun: 'advice post', hint: 'Ask about or share experience of getting into tech.' },
}
export const postTypes = Object.keys(postTypeMeta) as PostType[]

export const reactionMeta: Record<ReactionKind, { label: string; verb: string }> = {
  helpful: { label: 'Helpful', verb: 'Mark as helpful' },
  insightful: { label: 'Insightful', verb: 'Mark as insightful' },
  celebrate: { label: 'Congrats', verb: 'Congratulate' },
}
export const reactionKinds = Object.keys(reactionMeta) as ReactionKind[]

export const reportReasonLabels: Record<ReportReason, string> = {
  spam: 'Spam or advertising',
  harassment: 'Harassment or bullying',
  hate: 'Hateful or discriminatory',
  inappropriate: 'Inappropriate or explicit',
  misinformation: 'Misleading or harmful advice',
  'off-topic': 'Off-topic',
  other: 'Something else',
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** "3 hours ago", "yesterday", or a date for anything older than a week. */
export function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(seconds)
  if (abs < 60) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 7 * 86_400) return rtf.format(Math.round(seconds / 86_400), 'day')
  return dateFormat.format(new Date(iso))
}
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const plural = (n: number, word: string, many = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : many}`
