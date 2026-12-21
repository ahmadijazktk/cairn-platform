import type { AIConfig } from '../config.js'
import { type AIProvider, type GenerateRequest, type GenerateResult, numberOrNull, postJson } from './types.js'

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }>
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
}

/**
 * The Chat Completions API: OpenAI, Groq, and other services that implement
 * the same API (set AI_PROVIDER=openai-compatible and AI_BASE_URL).
 */
export function openAICompatibleProvider(config: AIConfig): AIProvider {
  // OpenAI and Groq accept max_completion_tokens (required by OpenAI's reasoning models);
  // other compatible services commonly only know max_tokens.
  const tokenParam = config.provider === 'openai-compatible' ? 'max_tokens' : 'max_completion_tokens'
  const supportsJsonMode = config.provider !== 'openai-compatible'

  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const body = {
        model: config.model,
        messages: [{ role: 'system', content: request.system }, ...request.messages],
        [tokenParam]: request.maxOutputTokens,
        ...((request.json || request.schema) && supportsJsonMode ? { response_format: { type: 'json_object' } } : {}),
      }
      const json = (await postJson(`${config.baseUrl}/chat/completions`, { authorization: `Bearer ${config.apiKey}` }, body, request.signal)) as ChatCompletion
      const choice = json.choices?.[0]
      const reason = choice?.finish_reason ?? ''
      return {
        text: choice?.message?.content ?? '',
        finishReason: reason === 'stop' ? 'stop' : reason === 'length' ? 'length' : reason === 'content_filter' ? 'filtered' : 'other',
        usage: {
          inputTokens: numberOrNull(json.usage?.prompt_tokens),
          outputTokens: numberOrNull(json.usage?.completion_tokens),
          totalTokens: numberOrNull(json.usage?.total_tokens),
        },
      }
    },
  }
}
