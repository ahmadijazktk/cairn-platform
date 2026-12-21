import { z } from 'zod'

/**
 * Runs code in an external, isolated sandbox that speaks the Judge0 API
 * (https://judge0.com): a self-hosted Judge0 server, or a hosted Judge0
 * plan. CAIRN never executes submitted code itself: no eval, no Function,
 * no child process. Without JUDGE0_URL, nothing is executed at all and
 * coding answers are reviewed by the AI instead, labelled as such.
 *
 *   JUDGE0_URL          e.g. http://judge0.internal:2358 or https://judge0-ce.p.rapidapi.com
 *   JUDGE0_AUTH_TOKEN   optional; sent in JUDGE0_AUTH_HEADER (default X-Auth-Token)
 *   JUDGE0_AUTH_HEADER  e.g. X-RapidAPI-Key for RapidAPI
 */

/** Judge0 CE language ids for the two languages CAIRN can test. */
const languageIds = { javascript: 63, python: 71 } as const
export type RunnableLanguage = keyof typeof languageIds

const aliases: Record<string, RunnableLanguage> = { javascript: 'javascript', js: 'javascript', node: 'javascript', nodejs: 'javascript', python: 'python', py: 'python', python3: 'python' }
export const runnableLanguage = (language: string | null | undefined): RunnableLanguage | null => (language ? (aliases[language.trim().toLowerCase()] ?? null) : null)

const LIMITS = { cpu_time_limit: 3, wall_time_limit: 6, memory_limit: 128_000, max_file_size: 64 }
const MAX_SOURCE = 20_000
const MARK = '__CAIRN_RESULT__'

const env = z.object({
  JUDGE0_URL: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  JUDGE0_AUTH_TOKEN: z.string().trim().optional(),
  JUDGE0_AUTH_HEADER: z.string().trim().regex(/^[A-Za-z0-9-]+$/).optional(),
})

function runnerConfig() {
  const parsed = env.safeParse(process.env)
  if (!parsed.success || !parsed.data.JUDGE0_URL) return null
  const url = parsed.data.JUDGE0_URL.replace(/\/$/, '')
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (parsed.data.JUDGE0_AUTH_TOKEN) headers[parsed.data.JUDGE0_AUTH_HEADER ?? 'X-Auth-Token'] = parsed.data.JUDGE0_AUTH_TOKEN
  if (/rapidapi\.com$/i.test(new URL(url).hostname)) headers['X-RapidAPI-Host'] = new URL(url).hostname
  return { url, headers }
}

export const codeRunnerConfigured = () => runnerConfig() !== null

export class RunnerError extends Error {}

interface Judge0Result {
  stdout: string | null
  stderr: string | null
  compile_output: string | null
  message: string | null
  status: { id: number; description: string }
}

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
const unb64 = (s: string | null) => (s ? Buffer.from(s, 'base64').toString('utf8') : '')

/** Sends one program to the sandbox and waits for the result (at most ~20 s). */
async function execute(language: RunnableLanguage, source: string): Promise<{ stdout: string; error: string | null }> {
  const config = runnerConfig()
  if (!config) throw new RunnerError('No code sandbox is configured.')
  if (source.length > MAX_SOURCE) throw new RunnerError('The code is too long to run.')
  let res: Response
  try {
    res = await fetch(`${config.url}/submissions?base64_encoded=true&wait=true`, {
      method: 'POST',
      headers: config.headers,
      body: JSON.stringify({ language_id: languageIds[language], source_code: b64(source), ...LIMITS }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new RunnerError('The code sandbox could not be reached.')
  }
  if (!res.ok) throw new RunnerError(`The code sandbox returned ${res.status}.`)
  const result = (await res.json().catch(() => null)) as Judge0Result | null
  if (!result?.status) throw new RunnerError('The code sandbox sent an unreadable result.')
  const stdout = unb64(result.stdout)
  // 3 = Accepted (ran to completion). Anything else: time limit, runtime or compile error.
  if (result.status.id !== 3) {
    const detail = (unb64(result.stderr) || unb64(result.compile_output) || unb64(result.message)).trim().split('\n').slice(-3).join('\n')
    return { stdout, error: `${result.status.description}${detail ? `: ${detail.slice(0, 300)}` : ''}` }
  }
  return { stdout, error: null }
}

/** Runs a whole program and returns what it printed (for predict-the-output exercises). */
export async function runProgram(language: RunnableLanguage, source: string) {
  return execute(language, source)
}

export interface TestCase {
  call: string
  expected: string
}
export interface TestOutcome {
  call: string
  expected: string
  actual: string
  passed: boolean
  error: string
}

/** Expected values are JSON; a bare word the AI wrote without quotes is read as a string. */
function canonical(text: string) {
  try {
    return JSON.stringify(JSON.parse(text))
  } catch {
    return JSON.stringify(text)
  }
}

function harness(language: RunnableLanguage, code: string, tests: TestCase[]) {
  if (language === 'javascript') {
    const calls = tests.map((t) => `() => (${t.call})`).join(',\n')
    return `${code}\n;(async () => {\n  const __tests = [\n${calls}\n  ];\n  for (const t of __tests) {\n    try { const v = await t(); console.log(${JSON.stringify(MARK)} + JSON.stringify({ ok: true, v: v === undefined ? null : v })) }\n    catch (e) { console.log(${JSON.stringify(MARK)} + JSON.stringify({ ok: false, e: String((e && e.message) || e) })) }\n  }\n})()\n`
  }
  const calls = tests.map((t) => `lambda: (${t.call})`).join(',\n    ')
  return `${code}\n\nimport json as __json\nfor __t in [\n    ${calls}\n]:\n    try:\n        print(${JSON.stringify(MARK)} + __json.dumps({"ok": True, "v": __t()}))\n    except Exception as __e:\n        print(${JSON.stringify(MARK)} + __json.dumps({"ok": False, "e": str(__e)}))\n`
}

/** Runs the learner's code (or a reference solution) against the test calls, in the sandbox. */
export async function runTests(language: RunnableLanguage, code: string, tests: TestCase[]): Promise<{ outcomes: TestOutcome[]; error: string | null }> {
  const { stdout, error } = await execute(language, harness(language, code, tests))
  const lines = stdout.split('\n').filter((l) => l.startsWith(MARK))
  const outcomes = tests.map((t, i) => {
    const line = lines[i]
    if (!line) return { ...t, actual: '', passed: false, error: error ?? 'The test did not run.' }
    try {
      const r = JSON.parse(line.slice(MARK.length)) as { ok: boolean; v?: unknown; e?: string }
      if (!r.ok) return { ...t, actual: '', passed: false, error: (r.e ?? 'Error').slice(0, 200) }
      const actual = JSON.stringify(r.v)
      return { ...t, actual: actual.slice(0, 300), passed: actual === canonical(t.expected), error: '' }
    } catch {
      return { ...t, actual: '', passed: false, error: 'Unreadable test output.' }
    }
  })
  return { outcomes, error }
}

/** Compares printed output loosely: line endings and trailing spaces do not matter. */
export const sameOutput = (a: string, b: string) => {
  const norm = (s: string) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim()
  return norm(a) === norm(b)
}
