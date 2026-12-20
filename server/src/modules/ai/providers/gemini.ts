import type { AIConfig } from '../config.js'
import { type AIProvider, type GenerateRequest, type GenerateResult, numberOrNull, postJson, ProviderError } from './types.js'

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string }>
  promptFeedback?: { blockReason?: string }
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; totalTokenCount?: number }
}

/** Google Gemini through its REST API (generateContent). */
export function geminiProvider(config: AIConfig): AIProvider {
  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`
      const body = {
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: {
          maxOutputTokens: request.maxOutputTokens,
          ...(request.json ? { responseMimeType: 'application/json' } : {}),
        },
      }
      const json = (await postJson(url, { 'x-goog-api-key': config.apiKey }, body, request.signal)) as GeminiResponse
      if (json.promptFeedback?.blockReason) throw new ProviderError('bad-request', `The request was blocked by the provider (${json.promptFeedback.blockReason}).`)
      const candidate = json.candidates?.[0]
      const text = (candidate?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
      const reason = candidate?.finishReason ?? ''
      const finishReason = reason === 'STOP' ? 'stop' : reason === 'MAX_TOKENS' ? 'length' : reason === 'SAFETY' || reason === 'RECITATION' ? 'filtered' : 'other'
      const u = json.usageMetadata
      const output = u ? (numberOrNull(u.candidatesTokenCount) ?? 0) + (numberOrNull(u.thoughtsTokenCount) ?? 0) : null
      return {
        text,
        finishReason,
        usage: {
          inputTokens: numberOrNull(u?.promptTokenCount),
          outputTokens: u && (u.candidatesTokenCount !== undefined || u.thoughtsTokenCount !== undefined) ? output : null,
          totalTokens: numberOrNull(u?.totalTokenCount),
        },
      }
    },
  }
}
