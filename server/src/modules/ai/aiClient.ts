import type { Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { type AIFeature, AIUsageModel } from './aiUsage.model.js'
import { type AIConfig, aiConfig, aiLimits } from './config.js'
import { geminiProvider } from './providers/gemini.js'
import { openAICompatibleProvider } from './providers/openaiCompatible.js'
import { type AIProvider, type ChatTurn, type GenerateResult, ProviderError } from './providers/types.js'

/**
 * The single way features talk to an AI provider: checks configuration and
 * the user's daily allowance, applies the timeout, and records usage.
 */

export function providerFor(config: AIConfig): AIProvider {
  return config.provider === 'gemini' ? geminiProvider(config) : openAICompatibleProvider(config)
}

export const aiNotConfigured = () =>
  new AppError(503, 'AI_NOT_CONFIGURED', 'The AI features are not set up on this server yet. Everything else in CAIRN keeps working.')

/** Start of the current day in UTC: daily allowances reset at midnight UTC. */
export function startOfUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

function dailyLimit(feature: AIFeature) {
  const l = aiLimits()
  return { assistant: l.dailyMessages, 'career-discovery': l.dailyAssessments, 'practice-generation': l.dailyPracticeSets, 'practice-review': l.dailyPracticeReviews }[feature]
}

const limitMessages: Record<AIFeature, (limit: number) => string> = {
  assistant: (n) => `You’ve used today’s ${n} assistant messages. The allowance resets at midnight UTC.`,
  'career-discovery': (n) => `You’ve used today’s ${n} AI career analyses. The allowance resets at midnight UTC.`,
  'practice-generation': (n) => `You’ve generated today’s ${n} practice sets. The allowance resets at midnight UTC; your saved sets are still here to practise.`,
  'practice-review': (n) => `You’ve used today’s ${n} AI answer reviews. Multiple-choice and other auto-marked questions still work; the allowance resets at midnight UTC.`,
}

export async function usedToday(userId: Types.ObjectId, feature: AIFeature) {
  return AIUsageModel.countDocuments({ user: userId, feature, step: { $ne: 'check' }, createdAt: { $gte: startOfUtcDay() } })
}

/** How much of today's allowance the user has left for a feature. */
export async function allowance(userId: Types.ObjectId, feature: AIFeature) {
  const limit = dailyLimit(feature)
  const used = await usedToday(userId, feature)
  return { limit, used, remaining: Math.max(0, limit - used), resetsAt: new Date(startOfUtcDay().getTime() + 86_400_000).toISOString() }
}

export async function assertAllowance(userId: Types.ObjectId, feature: AIFeature) {
  const { remaining, limit } = await allowance(userId, feature)
  if (remaining <= 0) throw new AppError(429, 'AI_DAILY_LIMIT', limitMessages[feature](limit))
}

const userMessages: Record<ProviderError['kind'], { status: number; message: string }> = {
  auth: { status: 503, message: 'The AI service rejected this server’s credentials. An administrator needs to check the AI settings.' },
  'rate-limited': { status: 503, message: 'The AI service is busy right now. Please try again in a minute.' },
  timeout: { status: 504, message: 'The AI service took too long to answer. Please try again.' },
  'bad-request': { status: 502, message: 'The AI service could not process this request. Try rephrasing or shortening it.' },
  unavailable: { status: 503, message: 'The AI service is unavailable right now. Please try again shortly.' },
  'bad-response': { status: 502, message: 'The AI service sent back an answer CAIRN could not read. Please try again.' },
  network: { status: 503, message: 'CAIRN could not reach the AI service. Please try again shortly.' },
}

export interface RunOptions {
  userId: Types.ObjectId
  feature: AIFeature
  system: string
  messages: ChatTurn[]
  json?: boolean
  schema?: Record<string, unknown>
  maxOutputTokens?: number
  /**
   * Lets one feature use more output than the general AI_MAX_OUTPUT_TOKENS
   * (a whole practice set is longer than a chat reply). Never above this value.
   */
  outputCeiling?: number
  /** A follow-up that checks another call's output: recorded, but not counted against the daily allowance. */
  step?: 'main' | 'check'
  /** A longer timeout for a known-long request; never shorter than the configured one. */
  timeoutMs?: number
}

/** Calls the configured provider once. Throws AppError with a safe message on any failure. */
export async function runAI(options: RunOptions): Promise<GenerateResult & { provider: string; model: string }> {
  const config = aiConfig()
  if (!config) throw aiNotConfigured()

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(config.timeoutMs, options.timeoutMs ?? 0))
  const started = Date.now()
  const record = (status: 'success' | 'error', extra: Partial<{ errorCode: string; usage: GenerateResult['usage'] }>) => {
    const u = extra.usage
    const cost =
      config.prices && u?.inputTokens != null && u.outputTokens != null
        ? Math.round(((u.inputTokens * config.prices.input + u.outputTokens * config.prices.output) / 1_000_000) * 1e6) / 1e6
        : null
    return AIUsageModel.create({
      user: options.userId,
      feature: options.feature,
      step: options.step ?? 'main',
      provider: config.provider,
      model: config.model,
      status,
      errorCode: extra.errorCode ?? null,
      inputTokens: u?.inputTokens ?? null,
      outputTokens: u?.outputTokens ?? null,
      totalTokens: u?.totalTokens ?? null,
      estimatedCostUsd: cost,
      latencyMs: Date.now() - started,
    })
  }

  try {
    const result = await providerFor(config).generate({
      system: options.system,
      messages: options.messages,
      maxOutputTokens: Math.min(options.maxOutputTokens ?? config.maxOutputTokens, options.outputCeiling ?? config.maxOutputTokens),
      json: options.json,
      schema: options.schema,
      signal: controller.signal,
    })
    if (!result.text.trim()) {
      await record('error', { errorCode: `empty-${result.finishReason}`, usage: result.usage })
      throw new AppError(
        502,
        'AI_EMPTY_RESPONSE',
        result.finishReason === 'filtered' ? 'The AI service declined to answer this request.' : 'The AI service returned an empty answer. Please try again.',
      )
    }
    await record('success', { usage: result.usage })
    return { ...result, provider: config.provider, model: config.model }
  } catch (error) {
    if (error instanceof AppError) throw error
    const providerError = error instanceof ProviderError ? error : new ProviderError('bad-response', (error as Error).message)
    await record('error', { errorCode: providerError.kind }).catch(() => {})
    // Logged without request content or credentials.
    console.warn(`[ai] ${config.provider}/${config.model} ${options.feature} failed: ${providerError.kind} ${providerError.status ?? ''}`.trim())
    const safe = userMessages[providerError.kind]
    throw new AppError(safe.status, 'AI_PROVIDER_ERROR', safe.message)
  } finally {
    clearTimeout(timer)
  }
}

/** Public status: whether AI works here, and the user's allowance. No keys, no internals. */
export async function aiStatus(userId: Types.ObjectId) {
  const config = aiConfig()
  if (!config) {
    return { available: false as const, provider: null, model: null, assistant: null, discovery: null, maxInputChars: null }
  }
  const [assistant, discovery] = await Promise.all([allowance(userId, 'assistant'), allowance(userId, 'career-discovery')])
  return { available: true as const, provider: config.label, model: config.model, assistant, discovery, maxInputChars: aiLimits().maxInputChars }
}

/**
 * Pulls the first JSON object out of a reply. Models sometimes wrap JSON in a
 * code fence or add a sentence; anything that still is not an object returns null.
 */
export function extractJsonObject(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? text
  const start = fenced.indexOf('{')
  const end = fenced.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    const value: unknown = JSON.parse(fenced.slice(start, end + 1))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}
