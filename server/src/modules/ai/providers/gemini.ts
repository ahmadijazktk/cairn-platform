import { ApiError, FinishReason, GoogleGenAI } from '@google/genai'
import type { AIConfig } from '../config.js'
import { type AIProvider, classifyStatus, type GenerateRequest, type GenerateResult, numberOrNull, ProviderError } from './types.js'

const finishReasons: Partial<Record<string, GenerateResult['finishReason']>> = {
  [FinishReason.STOP]: 'stop',
  [FinishReason.MAX_TOKENS]: 'length',
  [FinishReason.SAFETY]: 'filtered',
  [FinishReason.RECITATION]: 'filtered',
  [FinishReason.BLOCKLIST]: 'filtered',
  [FinishReason.PROHIBITED_CONTENT]: 'filtered',
  [FinishReason.SPII]: 'filtered',
}

/**
 * Google Gemini through the official SDK (@google/genai, generateContent).
 * The key is passed explicitly, so the SDK never picks up another key from
 * the environment. Retries happen only on a temporary overload (see below).
 */
export function geminiProvider(config: AIConfig): AIProvider {
  const client = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: {
      // Only set for tests or a proxy; the SDK's own default is Google's endpoint.
      ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}),
      // One more try, only when Google reports a temporary overload (503, "high
      // demand"), still inside CAIRN's overall timeout. Quota errors (429) are
      // never retried, so a learner's request never spends quota twice.
      retryOptions: { attempts: 2, httpStatusCodes: [503], initialDelay: 1, maxDelay: 2 },
    },
  })

  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      let response
      try {
        response = await client.models.generateContent({
          model: config.model,
          contents: request.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          config: {
            systemInstruction: request.system,
            maxOutputTokens: request.maxOutputTokens,
            ...(request.json || request.schema ? { responseMimeType: 'application/json' } : {}),
            ...(request.schema ? { responseJsonSchema: request.schema } : {}),
            abortSignal: request.signal,
          },
        })
      } catch (error) {
        if (request.signal.aborted) throw new ProviderError('timeout', 'The AI provider took too long to respond.')
        if (error instanceof ApiError) {
          // Google's message describes the problem (quota, model, key); it never contains the key.
          // Google reports a wrong or revoked key as 400 API_KEY_INVALID, not 401/403.
          const kind = /API_KEY_INVALID|API key not valid|API_KEY_SERVICE_BLOCKED/.test(error.message) ? 'auth' : classifyStatus(error.status)
          throw new ProviderError(kind, `Provider returned ${error.status}: ${error.message.slice(0, 300)}`, error.status)
        }
        throw new ProviderError('network', `Could not reach the AI provider (${(error as Error).message}).`)
      }

      if (response.promptFeedback?.blockReason) throw new ProviderError('bad-request', `The request was blocked by the provider (${response.promptFeedback.blockReason}).`)
      const candidate = response.candidates?.[0]
      // Thought summaries are never shown; only the answer parts are.
      const text = (candidate?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
      const u = response.usageMetadata
      const output = u ? (numberOrNull(u.candidatesTokenCount) ?? 0) + (numberOrNull(u.thoughtsTokenCount) ?? 0) : null
      return {
        text,
        finishReason: finishReasons[candidate?.finishReason ?? ''] ?? 'other',
        usage: {
          inputTokens: numberOrNull(u?.promptTokenCount),
          outputTokens: u && (u.candidatesTokenCount !== undefined || u.thoughtsTokenCount !== undefined) ? output : null,
          totalTokens: numberOrNull(u?.totalTokenCount),
        },
      }
    },
  }
}
