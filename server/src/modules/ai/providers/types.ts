/** The one interface every AI provider adapter implements. Features never call a provider directly. */

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface GenerateRequest {
  system: string
  messages: ChatTurn[]
  maxOutputTokens: number
  /** Ask the provider for a JSON object (where it supports a JSON mode). The reply is still validated. */
  json?: boolean
  /** A JSON Schema for the reply, for providers that enforce one (Gemini). The reply is still validated. */
  schema?: Record<string, unknown>
  signal: AbortSignal
}

export interface TokenUsage {
  /** Only what the provider reported; null when it did not say. */
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
}

export interface GenerateResult {
  text: string
  /** "length" when the reply was cut off by the token limit. */
  finishReason: 'stop' | 'length' | 'filtered' | 'other'
  usage: TokenUsage
}

export interface AIProvider {
  generate(request: GenerateRequest): Promise<GenerateResult>
}

/** A provider failure, classified so callers can respond without leaking provider details. */
export class ProviderError extends Error {
  readonly kind: 'auth' | 'rate-limited' | 'timeout' | 'bad-request' | 'unavailable' | 'bad-response' | 'network'
  readonly status: number | null

  constructor(kind: ProviderError['kind'], message: string, status: number | null = null) {
    super(message)
    this.name = 'ProviderError'
    this.kind = kind
    this.status = status
  }
}

export function classifyStatus(status: number): ProviderError['kind'] {
  if (status === 401 || status === 403) return 'auth'
  if (status === 429) return 'rate-limited'
  if (status === 408 || status === 504) return 'timeout'
  if (status >= 500) return 'unavailable'
  return 'bad-request'
}

/** POSTs JSON and returns the parsed body, turning every failure into a ProviderError. */
export async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal) {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal })
  } catch (error) {
    if (signal.aborted) throw new ProviderError('timeout', 'The AI provider took too long to respond.')
    throw new ProviderError('network', `Could not reach the AI provider (${(error as Error).message}).`)
  }
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  if (!res.ok) {
    // Provider messages can be useful in logs; they never contain our key.
    const detail = (json as { error?: { message?: string } } | null)?.error?.message ?? text.slice(0, 200)
    throw new ProviderError(classifyStatus(res.status), `Provider returned ${res.status}: ${detail}`, res.status)
  }
  if (json === null) throw new ProviderError('bad-response', 'The AI provider returned a response that was not JSON.')
  return json
}

export const numberOrNull = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
