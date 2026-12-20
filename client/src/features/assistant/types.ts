/** Shapes returned by the API (server/src/modules/assistant). */

export const assistantModes = ['general', 'explain', 'code', 'debug', 'practice', 'interview', 'revision', 'project', 'recommend'] as const
export type AssistantMode = (typeof assistantModes)[number]

export const modeLabels: Record<AssistantMode, { label: string; hint: string }> = {
  general: { label: 'General', hint: 'Ask anything about learning tech.' },
  explain: { label: 'Explain a concept', hint: 'Plain-language explanations with examples.' },
  code: { label: 'Explain code', hint: 'Paste code to have it explained step by step.' },
  debug: { label: 'Debug', hint: 'Paste the error and the code; get help finding the cause.' },
  practice: { label: 'Practice questions', hint: 'Questions to test yourself, answers on request.' },
  interview: { label: 'Interview prep', hint: 'Practice questions and feedback for your path.' },
  revision: { label: 'Revision', hint: 'Revise from your real quiz results.' },
  project: { label: 'Project guidance', hint: 'Hints and planning, not finished solutions.' },
  recommend: { label: 'What to learn next', hint: 'Suggestions from your progress and CAIRN’s library.' },
}

export interface ConversationContext {
  career: string | null
  topicKey: string | null
  projectSlug: string | null
  quizAttemptId: string | null
}

export interface Conversation {
  id: string
  title: string
  mode: AssistantMode
  context: ConversationContext
  messageCount: number
  preview: string
  lastMessageAt: string
  createdAt: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  mode: AssistantMode
  /** Which pieces of the learner's CAIRN data were given to the AI for this reply. */
  contextUsed: string[]
  truncated: boolean
  createdAt: string
}

export interface Suggestion {
  label: string
  prompt: string
  mode: AssistantMode
}
