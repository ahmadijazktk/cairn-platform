import { isValidObjectId, type Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { aiNotConfigured, assertAllowance, runAI } from '../ai/aiClient.js'
import { aiConfig, aiLimits } from '../ai/config.js'
import { loadRoadmapForProgress } from '../careers/careers.service.js'
import { primarySummary } from '../careers/progress.service.js'
import type { CareerPathSlug } from '../../config/catalog.js'
import { ProjectModel } from '../projects/project.model.js'
import { UserProjectModel } from '../projects/userProject.model.js'
import { QuizAttemptModel } from '../quizzes/quizAttempt.model.js'
import { performance } from '../quizzes/quizzes.service.js'
import type { UserDocument } from '../users/user.model.js'
import { AIConversationModel, AIMessageModel, type AssistantMode, type ConversationRecord, type MessageRecord } from './assistant.models.js'
import { type ContextRefs, retrieveContext } from './context.js'
import { assistantSystemPrompt } from './prompts.js'

const DEFAULT_TITLE = 'New conversation'
const MAX_HISTORY_CHARS = 16_000
const notFound = () => new AppError(404, 'CONVERSATION_NOT_FOUND', 'That conversation does not exist.')

export interface ContextInput {
  career?: string | null
  topicKey?: string | null
  projectSlug?: string | null
  quizAttemptId?: string | null
}

function serializeConversation(c: ConversationRecord) {
  return {
    id: String(c._id),
    title: c.title,
    mode: c.mode as AssistantMode,
    context: {
      career: c.context?.career ?? null,
      topicKey: c.context?.topicKey ?? null,
      projectSlug: c.context?.projectSlug ?? null,
      quizAttemptId: c.context?.quizAttemptId ? String(c.context.quizAttemptId) : null,
    },
    messageCount: c.messageCount,
    preview: c.preview,
    lastMessageAt: c.lastMessageAt.toISOString(),
    createdAt: c.createdAt.toISOString(),
  }
}

function serializeMessage(m: MessageRecord) {
  return {
    id: String(m._id),
    role: m.role,
    content: m.content,
    mode: m.mode as AssistantMode,
    contextUsed: m.contextUsed,
    truncated: m.truncated,
    createdAt: m.createdAt.toISOString(),
  }
}

async function own(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw notFound()
  const c = await AIConversationModel.findOne({ _id: id, user: userId }).lean<ConversationRecord>()
  if (!c) throw notFound()
  return c
}

/**
 * Checks references before they are stored: the quiz attempt and project must
 * be the learner's own, and the topic must exist. Invalid references are dropped.
 */
async function checkContext(userId: Types.ObjectId, input: ContextInput) {
  const out = { career: null as CareerPathSlug | null, topicKey: null as string | null, projectSlug: null as string | null, quizAttemptId: null as Types.ObjectId | null }
  if (input.career) {
    const loaded = await loadRoadmapForProgress(input.career as CareerPathSlug).catch(() => null)
    if (loaded) {
      out.career = input.career as CareerPathSlug
      if (input.topicKey && loaded.roadmap.stages.some((s) => s.topics.some((t) => t.key === input.topicKey))) out.topicKey = input.topicKey
    }
  }
  if (input.projectSlug && (await UserProjectModel.exists({ user: userId, projectSlug: input.projectSlug }))) out.projectSlug = input.projectSlug
  if (input.quizAttemptId && isValidObjectId(input.quizAttemptId)) {
    const attempt = await QuizAttemptModel.exists({ _id: input.quizAttemptId, user: userId, status: 'submitted' })
    if (attempt) out.quizAttemptId = attempt._id
  }
  return out
}

/** A readable title for a conversation started from a topic, project or quiz. */
async function titleFor(context: Awaited<ReturnType<typeof checkContext>>, userId: Types.ObjectId) {
  if (context.quizAttemptId) {
    const a = await QuizAttemptModel.findOne({ _id: context.quizAttemptId, user: userId }, { quizTitle: 1 }).lean()
    if (a) return `Review: ${a.quizTitle}`
  }
  if (context.projectSlug) {
    const p = await ProjectModel.findOne({ slug: context.projectSlug }, { title: 1 }).lean()
    if (p) return `Project: ${p.title}`
  }
  if (context.career && context.topicKey) {
    const loaded = await loadRoadmapForProgress(context.career as CareerPathSlug).catch(() => null)
    const topic = loaded?.roadmap.stages.flatMap((s) => s.topics).find((t) => t.key === context.topicKey)
    if (topic) return `Topic: ${topic.title}`
  }
  return DEFAULT_TITLE
}

export async function createConversation(userId: Types.ObjectId, input: { title?: string; mode: AssistantMode; context: ContextInput }) {
  const context = await checkContext(userId, input.context)
  const title = input.title?.trim() || (await titleFor(context, userId))
  const created = await AIConversationModel.create({ user: userId, title: title.slice(0, 80), titleEdited: Boolean(input.title?.trim()), mode: input.mode, context })
  return serializeConversation(created.toObject() as ConversationRecord)
}

export async function listConversations(userId: Types.ObjectId) {
  const list = await AIConversationModel.find({ user: userId }).sort({ lastMessageAt: -1 }).limit(200).lean<ConversationRecord[]>()
  return list.map(serializeConversation)
}

export async function getConversation(userId: Types.ObjectId, id: string) {
  const c = await own(userId, id)
  const messages = await AIMessageModel.find({ conversation: c._id, user: userId }).sort({ createdAt: 1, _id: 1 }).limit(500).lean<MessageRecord[]>()
  return { conversation: serializeConversation(c), messages: messages.map(serializeMessage) }
}

export async function renameConversation(userId: Types.ObjectId, id: string, title: string) {
  const c = await own(userId, id)
  const updated = await AIConversationModel.findOneAndUpdate({ _id: c._id, user: userId }, { $set: { title, titleEdited: true } }, { returnDocument: 'after' }).lean<ConversationRecord>()
  return serializeConversation(updated!)
}

export async function deleteConversation(userId: Types.ObjectId, id: string) {
  const c = await own(userId, id)
  await AIMessageModel.deleteMany({ conversation: c._id, user: userId })
  await AIConversationModel.deleteOne({ _id: c._id, user: userId })
}

/** The recent turns sent with each request: a fixed number of messages and a character budget. */
function historyFor(messages: MessageRecord[]) {
  const { historyMessages } = aiLimits()
  const recent = historyMessages > 0 ? messages.slice(-historyMessages) : []
  const turns: Array<{ role: 'user' | 'assistant'; content: string }> = []
  let budget = MAX_HISTORY_CHARS
  for (const m of recent.reverse()) {
    const content = m.content.length > 4000 ? `${m.content.slice(0, 4000)}\n[…shortened]` : m.content
    if (content.length > budget) break
    budget -= content.length
    turns.unshift({ role: m.role as 'user' | 'assistant', content })
  }
  // Providers expect the conversation to start with the user.
  while (turns[0]?.role === 'assistant') turns.shift()
  return turns
}

export interface SendInput {
  content: string
  mode: AssistantMode
  context?: ContextInput
}

/**
 * Sends one message: retrieves context, calls the provider, then stores the
 * learner's message and the reply together. Nothing is stored if the call fails,
 * so the learner can simply try again.
 */
export async function sendMessage(user: UserDocument, id: string, input: SendInput) {
  const userId = user._id
  const c = await own(userId, id)
  if (!aiConfig()) throw aiNotConfigured()
  const { maxInputChars } = aiLimits()
  if (input.content.length > maxInputChars)
    throw new AppError(400, 'VALIDATION_ERROR', `Messages can be up to ${maxInputChars.toLocaleString('en')} characters.`, { content: `Keep this under ${maxInputChars} characters.` })
  await assertAllowance(userId, 'assistant')

  // A context given with the message (for example, a new topic) replaces the conversation's.
  let refs: ContextRefs = {
    career: c.context?.career ?? null,
    topicKey: c.context?.topicKey ?? null,
    projectSlug: c.context?.projectSlug ?? null,
    quizAttemptId: c.context?.quizAttemptId ? String(c.context.quizAttemptId) : null,
  }
  let newContext: Awaited<ReturnType<typeof checkContext>> | null = null
  if (input.context) {
    newContext = await checkContext(userId, input.context)
    refs = { ...newContext, quizAttemptId: newContext.quizAttemptId ? String(newContext.quizAttemptId) : null }
  }

  const previous = await AIMessageModel.find({ conversation: c._id, user: userId }).sort({ createdAt: -1, _id: -1 }).limit(40).lean<MessageRecord[]>()
  const retrieved = await retrieveContext(user, refs, input.mode, input.content)
  const result = await runAI({
    userId,
    feature: 'assistant',
    system: assistantSystemPrompt(input.mode, retrieved.sections),
    messages: [...historyFor(previous.reverse()), { role: 'user', content: input.content }],
  })

  const now = Date.now()
  const [userMessage, reply] = await AIMessageModel.insertMany([
    { conversation: c._id, user: userId, role: 'user', content: input.content, mode: input.mode, createdAt: new Date(now) },
    {
      conversation: c._id,
      user: userId,
      role: 'assistant',
      content: result.text,
      mode: input.mode,
      contextUsed: retrieved.used,
      truncated: result.finishReason === 'length',
      provider: result.provider,
      model: result.model,
      createdAt: new Date(now + 1),
    },
  ])
  const set: Record<string, unknown> = {
    mode: input.mode,
    lastMessageAt: new Date(now + 1),
    preview: result.text.replace(/[#*`>_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160),
  }
  if (newContext) set.context = newContext
  if (!c.titleEdited && c.title === DEFAULT_TITLE) set.title = input.content.replace(/\s+/g, ' ').trim().slice(0, 60) || DEFAULT_TITLE
  const updated = await AIConversationModel.findOneAndUpdate({ _id: c._id, user: userId }, { $set: set, $inc: { messageCount: 2 } }, { returnDocument: 'after' }).lean<ConversationRecord>()
  return {
    conversation: serializeConversation(updated!),
    messages: [serializeMessage(userMessage!.toObject() as MessageRecord), serializeMessage(reply!.toObject() as MessageRecord)],
  }
}

/* ---------- Suggested prompts, built from the learner's own data ---------- */

export interface Suggestion {
  label: string
  prompt: string
  mode: AssistantMode
}

export async function suggestions(user: UserDocument, refs: ContextInput): Promise<Suggestion[]> {
  const out: Suggestion[] = []
  const userId = user._id
  const context = await checkContext(userId, refs)
  if (context.quizAttemptId) {
    const a = await QuizAttemptModel.findOne({ _id: context.quizAttemptId, user: userId }, { quizTitle: 1 }).lean()
    if (a) out.push({ label: 'Go through my mistakes', prompt: `Help me understand the questions I got wrong in "${a.quizTitle}".`, mode: 'revision' })
  }
  if (context.projectSlug) {
    const p = await ProjectModel.findOne({ slug: context.projectSlug }, { title: 1 }).lean()
    if (p) {
      out.push({ label: 'Plan my next step', prompt: `I’m working on "${p.title}". Help me plan the next milestone step by step.`, mode: 'project' })
      out.push({ label: 'Understand the requirements', prompt: `Can you walk me through the requirements of "${p.title}" and what each one means?`, mode: 'project' })
    }
  }
  let topicTitle: string | null = null
  if (context.career && context.topicKey) {
    const loaded = await loadRoadmapForProgress(context.career as CareerPathSlug).catch(() => null)
    topicTitle = loaded?.roadmap.stages.flatMap((s) => s.topics).find((t) => t.key === context.topicKey)?.title ?? null
  }
  const summary = await primarySummary(user).catch(() => null)
  const careerTitle = summary ? (await loadRoadmapForProgress(summary.careerSlug as CareerPathSlug).catch(() => null))?.career.title : null
  topicTitle ??= summary?.resume?.title ?? null
  if (topicTitle) {
    out.push({ label: `Explain ${topicTitle}`, prompt: `Explain ${topicTitle} in simple language, with an example.`, mode: 'explain' })
    out.push({ label: 'Practice questions', prompt: `Give me practice questions about ${topicTitle}.`, mode: 'practice' })
  }
  const weak = (await performance(userId).catch(() => null))?.needsRevision[0]
  if (weak) out.push({ label: `Revise ${weak.title}`, prompt: `My quiz results show I’m weak on ${weak.title}. Help me revise it.`, mode: 'revision' })
  if (careerTitle) out.push({ label: 'Interview practice', prompt: `Help me prepare for a ${careerTitle} interview at my level.`, mode: 'interview' })
  if (!context.projectSlug) {
    const active = await UserProjectModel.findOne({ user: userId, status: 'in-progress' }, { projectSlug: 1 }).sort({ lastActivityAt: -1 }).lean()
    const p = active ? await ProjectModel.findOne({ slug: active.projectSlug }, { title: 1 }).lean() : null
    if (p) out.push({ label: `Help with ${p.title}`, prompt: `I’m stuck on my "${p.title}" project. Can you help me break down what to do next?`, mode: 'project' })
  }
  out.push({ label: 'Explain some code', prompt: 'Can you explain this code line by line?\n\n```\n\n```', mode: 'code' })
  out.push({ label: 'Help with an error', prompt: 'I’m getting this error:\n\n```\n\n```\n\nHere is the code that causes it:\n\n```\n\n```', mode: 'debug' })
  out.push({ label: 'What should I learn next?', prompt: 'Based on where I am, what should I learn next, and which CAIRN resources would help?', mode: 'recommend' })
  const seen = new Set<string>()
  return out.filter((s) => !seen.has(s.label) && seen.add(s.label)).slice(0, 7)
}
