/**
 * Checks the AI provider settings with one tiny real request, without a
 * database and without printing the key:  npm run ai:check
 */
import { existsSync } from 'node:fs'
import { aiConfig, aiConfigProblem } from '../modules/ai/config.js'
import { providerFor } from '../modules/ai/aiClient.js'
import { ProviderError } from '../modules/ai/providers/types.js'

if (existsSync('.env')) process.loadEnvFile('.env')

const config = aiConfig()
if (!config) {
  console.log(`AI is not configured: ${aiConfigProblem()}`)
  console.log('For Google Gemini, add GEMINI_API_KEY to server/.env (see .env.example). Other providers: AI_PROVIDER, AI_MODEL, AI_API_KEY.')
  process.exit(1)
}

console.log(`Provider: ${config.label} (${config.provider}), model: ${config.model}`)
console.log(`Endpoint: ${config.baseUrl ?? 'Google default (official SDK)'}`)
const controller = new AbortController()
const timer = setTimeout(() => controller.abort(), config.timeoutMs)
const started = Date.now()
try {
  const result = await providerFor(config).generate({
    system: 'You are a connection test. Reply with exactly: CAIRN OK',
    messages: [{ role: 'user', content: 'Connection test.' }],
    maxOutputTokens: 256,
    signal: controller.signal,
  })
  console.log(`Reply (${Date.now() - started} ms, finish: ${result.finishReason}): ${JSON.stringify(result.text.trim().slice(0, 80))}`)
  const u = result.usage
  console.log(`Tokens reported: input ${u.inputTokens ?? 'n/a'}, output ${u.outputTokens ?? 'n/a'}, total ${u.totalTokens ?? 'n/a'}`)
  process.exit(result.text.trim() ? 0 : 1)
} catch (error) {
  const e = error as ProviderError
  console.log(`Failed: ${e.kind ?? 'error'}: ${e.message}`)
  process.exit(1)
} finally {
  clearTimeout(timer)
}
