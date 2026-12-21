import { z } from 'zod'

/**
 * AI configuration, read from the environment on every use so it can be
 * changed per deployment (and per test) without touching feature code.
 * The key never leaves the server and is never logged.
 */
export const aiProviders = ['gemini', 'openai', 'groq', 'openai-compatible'] as const
export type AIProviderName = (typeof aiProviders)[number]

const optionalNumber = (schema: z.ZodNumber, fallback: number) =>
  z.preprocess((v) => (v === undefined || v === '' ? undefined : v), z.coerce.number().pipe(schema).default(fallback))
const optionalPrice = z.preprocess((v) => (v === undefined || v === '' ? undefined : v), z.coerce.number().min(0).optional())

const schema = z.object({
  AI_PROVIDER: z.preprocess((v) => (v === '' ? undefined : v), z.enum(aiProviders).optional()),
  AI_MODEL: z.string().trim().optional(),
  AI_API_KEY: z.string().trim().optional(),
  /** Google Gemini's key and model. GEMINI_API_KEY alone is enough to turn Gemini on. */
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().optional(),
  /** Required for openai-compatible; optional override for the others (proxies, tests). */
  AI_BASE_URL: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  AI_TIMEOUT_MS: optionalNumber(z.number().int().min(2000).max(120_000), 25_000),
  AI_MAX_OUTPUT_TOKENS: optionalNumber(z.number().int().min(128).max(16_000), 1500),
  AI_MAX_INPUT_CHARS: optionalNumber(z.number().int().min(200).max(50_000), 6000),
  AI_HISTORY_MESSAGES: optionalNumber(z.number().int().min(0).max(40), 10),
  AI_DAILY_MESSAGES_PER_USER: optionalNumber(z.number().int().min(0).max(10_000), 40),
  AI_DAILY_ASSESSMENTS_PER_USER: optionalNumber(z.number().int().min(0).max(1000), 5),
  /** Practice: generated sets and AI answer reviews per member per day, and the size of one generated set. */
  AI_DAILY_PRACTICE_SETS_PER_USER: optionalNumber(z.number().int().min(0).max(1000), 8),
  AI_DAILY_PRACTICE_REVIEWS_PER_USER: optionalNumber(z.number().int().min(0).max(10_000), 60),
  AI_PRACTICE_MAX_OUTPUT_TOKENS: optionalNumber(z.number().int().min(1000).max(32_000), 12_000),
  /** Optional prices in US dollars per million tokens, used only to estimate cost. */
  AI_PRICE_INPUT_PER_MTOK: optionalPrice,
  AI_PRICE_OUTPUT_PER_MTOK: optionalPrice,
})

/**
 * Used when GEMINI_MODEL is not set. Checked against Google's model and
 * pricing pages on 2026-12-21: listed as Stable, with a free tier ("Free of
 * charge"). Chosen over gemini-3.8-flash after real requests that day: 3.8
 * Flash spent its time "thinking" (10-26 s, often past the timeout) and
 * returned "high demand" 503s, while 3.5 Flash-Lite answered in 1.5-3.5 s.
 * Free-tier quotas are set per Google project (AI Studio rate-limit page).
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

/** null: the official SDK chooses Google's endpoint. */
const defaultBaseUrls: Record<AIProviderName, string | null> = {
  gemini: null,
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  'openai-compatible': null,
}

const providerLabels: Record<AIProviderName, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  groq: 'Groq',
  'openai-compatible': 'OpenAI-compatible provider',
}

export interface AIConfig {
  provider: AIProviderName
  label: string
  model: string
  apiKey: string
  /** null only for Gemini, where the SDK uses Google's own endpoint. */
  baseUrl: string | null
  timeoutMs: number
  maxOutputTokens: number
  prices: { input: number; output: number } | null
}

export interface AILimits {
  maxInputChars: number
  historyMessages: number
  dailyMessages: number
  dailyAssessments: number
  dailyPracticeSets: number
  dailyPracticeReviews: number
  practiceMaxOutputTokens: number
}

function read() {
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    return { config: null, problem: `AI settings are invalid: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}.`, raw: null }
  }
  const raw = parsed.data
  const provider = raw.AI_PROVIDER ?? (raw.GEMINI_API_KEY ? 'gemini' : undefined)
  if (!provider) return { config: null, problem: 'No AI provider is set up: add GEMINI_API_KEY to the server environment (server/.env locally).', raw }
  const isGemini = provider === 'gemini'
  const model = isGemini ? (raw.GEMINI_MODEL || raw.AI_MODEL || DEFAULT_GEMINI_MODEL) : raw.AI_MODEL
  const apiKey = isGemini ? raw.GEMINI_API_KEY || raw.AI_API_KEY : raw.AI_API_KEY
  if (!model) return { config: null, problem: 'AI_MODEL is not set.', raw }
  if (!apiKey) return { config: null, problem: isGemini ? 'GEMINI_API_KEY is not set (server/.env locally, or the host’s environment variables).' : 'AI_API_KEY is not set.', raw }
  const baseUrl = raw.AI_BASE_URL ?? defaultBaseUrls[provider]
  if (!baseUrl && !isGemini) return { config: null, problem: 'AI_BASE_URL is required for an openai-compatible provider.', raw }
  const prices =
    raw.AI_PRICE_INPUT_PER_MTOK !== undefined && raw.AI_PRICE_OUTPUT_PER_MTOK !== undefined
      ? { input: raw.AI_PRICE_INPUT_PER_MTOK, output: raw.AI_PRICE_OUTPUT_PER_MTOK }
      : null
  const config: AIConfig = {
    provider,
    label: providerLabels[provider],
    model,
    apiKey,
    baseUrl: baseUrl ? baseUrl.replace(/\/$/, '') : null,
    timeoutMs: raw.AI_TIMEOUT_MS,
    maxOutputTokens: raw.AI_MAX_OUTPUT_TOKENS,
    prices,
  }
  return { config, problem: null, raw }
}

/** The active provider configuration, or null when AI is not set up. */
export const aiConfig = (): AIConfig | null => read().config

/** Why AI is unavailable, for server logs and the admin view (never includes secrets). */
export const aiConfigProblem = (): string | null => read().problem

export function aiLimits(): AILimits {
  const raw = schema.safeParse(process.env)
  const d = raw.success ? raw.data : schema.parse({})
  return {
    maxInputChars: d.AI_MAX_INPUT_CHARS,
    historyMessages: d.AI_HISTORY_MESSAGES,
    dailyMessages: d.AI_DAILY_MESSAGES_PER_USER,
    dailyAssessments: d.AI_DAILY_ASSESSMENTS_PER_USER,
    dailyPracticeSets: d.AI_DAILY_PRACTICE_SETS_PER_USER,
    dailyPracticeReviews: d.AI_DAILY_PRACTICE_REVIEWS_PER_USER,
    practiceMaxOutputTokens: d.AI_PRACTICE_MAX_OUTPUT_TOKENS,
  }
}
