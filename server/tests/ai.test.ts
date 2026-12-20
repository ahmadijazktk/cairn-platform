/**
 * Career discovery and the learning assistant, against a real MongoDB and a
 * local stand-in for the AI providers' HTTP APIs (OpenAI-style and Gemini).
 * The stand-in only exists here: the app itself never fakes AI replies.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_AI_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_ai'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
for (const key of Object.keys(process.env)) if (key.startsWith('AI_') || key.startsWith('GEMINI_')) delete process.env[key]

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncProjects } = await import('../src/modules/projects/project.sync.js')
const { syncQuizzes } = await import('../src/modules/quizzes/quiz.sync.js')
const { AIUsageModel } = await import('../src/modules/ai/aiUsage.model.js')
const { AIMessageModel } = await import('../src/modules/assistant/assistant.models.js')
const { questionnaire } = await import('../src/content/discovery/questionnaire.js')
const { default: bcrypt } = await import('bcrypt')
const { UserModel } = await import('../src/modules/users/user.model.js')

/* ---------- A stand-in provider ---------- */

type Behaviour = 'ok' | 'bad-json' | 'wrong-career' | 'rate-limited' | 'server-error' | 'slow' | 'auth' | 'overloaded-once'
let behaviour: Behaviour = 'ok'
const requests: Array<{ path: string; headers: IncomingMessage['headers']; body: any }> = []
let fake: Server
const KEY = `test-key-${randomBytes(8).toString('hex')}`

function careerReply(payload: { shortlist: Array<{ slug: string; title: string }> }) {
  const [first, second, third] = payload.shortlist
  if (behaviour === 'bad-json') return 'Here is my answer: {"summary": "oops"'
  return JSON.stringify({
    summary: 'You enjoy data and finding patterns, and you have some Python.',
    primary: {
      career: behaviour === 'wrong-career' ? 'astronaut' : first!.slug,
      why: `You chose to work with data and patterns, which is the heart of ${first!.title}.`,
      matchingInterests: ['Working with data and numbers'],
      existingSkills: ['Python'],
      skillsToDevelop: ['Statistics'],
      challenges: ['Maths takes practice.'],
      startingPoint: 'Begin with the first roadmap stage.',
    },
    alternatives: [
      { career: second!.slug, why: 'Shares your interest in data.', difference: 'More engineering.', sharedStrengths: ['Python'] },
      { career: third!.slug, why: 'Also analytical.', difference: 'More modelling.', sharedStrengths: [] },
    ],
  })
}

function replyText(system: string, messages: Array<{ content: string }>) {
  if (system.includes('career guide')) return careerReply(JSON.parse(messages[messages.length - 1]!.content))
  return `## Answer\n\nYou asked: ${messages[messages.length - 1]!.content.slice(0, 40)}\n\n\`\`\`js\nconsole.log('hi')\n\`\`\`\n\nTurns seen: ${messages.length}`
}

async function startFake() {
  fake = createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : null
    requests.push({ path: req.url ?? '', headers: req.headers, body })
    const send = (status: number, json: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(json))
    }
    // Decided on arrival: a slow request from an earlier test that wakes up
    // later must not act on (or consume) a later test's behaviour.
    const mode = behaviour
    if (mode === 'slow') await new Promise((r) => setTimeout(r, 2600))
    if (mode === 'rate-limited') return send(429, { error: { message: 'Rate limit reached' } })
    if (mode === 'server-error') return send(500, { error: { message: 'boom' } })
    if (mode === 'overloaded-once') {
      behaviour = 'ok'
      return send(503, { error: { code: 503, message: 'This model is currently experiencing high demand.', status: 'UNAVAILABLE' } })
    }
    if (mode === 'auth') return send(401, { error: { message: 'Invalid API key' } })
    if (req.url?.endsWith('/chat/completions')) {
      if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { error: { message: 'bad key' } })
      const system = body.messages[0].content
      const text = replyText(system, body.messages.slice(1))
      return send(200, { choices: [{ message: { content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 } })
    }
    if (req.url?.includes(':generateContent')) {
      if (req.headers['x-goog-api-key'] !== KEY) return send(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } })
      const system = body.systemInstruction.parts[0].text
      const text = replyText(system, body.contents.map((c: { parts: Array<{ text: string }> }) => ({ content: c.parts[0]!.text })))
      return send(200, { candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 90, candidatesTokenCount: 30, totalTokenCount: 120 } })
    }
    send(404, { error: { message: 'not found' } })
  })
  fake.listen(0)
  await new Promise((r) => fake.once('listening', r))
  return `http://127.0.0.1:${(fake.address() as AddressInfo).port}`
}

let fakeUrl = ''
function useProvider(provider: 'openai-compatible' | 'gemini' | 'groq' | null, extra: Record<string, string> = {}) {
  for (const key of Object.keys(process.env)) if (key.startsWith('AI_') || key.startsWith('GEMINI_')) delete process.env[key]
  behaviour = 'ok'
  if (!provider) return
  Object.assign(process.env, { AI_PROVIDER: provider, AI_MODEL: 'test-model', AI_API_KEY: KEY, AI_BASE_URL: fakeUrl, ...extra })
}

/* ---------- App helpers ---------- */

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>

async function call(method: string, path: string, options: { body?: unknown; cookie?: string | null } = {}) {
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null, raw: text }
}

const PASSWORD = 'trail-head-42'
let passwordHash = ''
async function signIn(email: string, profile: Record<string, unknown> = {}, role = 'learner') {
  passwordHash ||= await bcrypt.hash(PASSWORD, 4)
  await UserModel.create({ email, passwordHash, role, profile: { fullName: 'Private Person', ...profile } })
  const res = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
  assert.equal(res.status, 200)
  return res.cookie ?? (await loginCookie(email))
}
async function loginCookie(email: string) {
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST', headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })
  return res.headers.get('set-cookie')!.split(';')[0]!
}

const dataAnswers = {
  interests: ['data', 'intelligent'],
  problems: ['patterns', 'predict'],
  experience: 'some-programming',
  skills: ['python', 'statistics', 'spreadsheets'],
  otherSkills: 'I build reports at work',
  layer: 'back',
  focus: 'logic',
  output: 'analyse',
  approach: 'research',
  collaboration: 'mixed',
  goals: ['career-change', 'remote'],
  learningStyle: 'projects',
  weeklyHours: '10-20',
}

let ana = ''
let ben = ''

before(async () => {
  fakeUrl = await startFake()
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  await syncResources()
  await syncProjects()
  await syncQuizzes()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  ana = await loginCookie((await UserModel.create({ email: 'ana@example.com', passwordHash: await bcrypt.hash(PASSWORD, 4), profile: { fullName: 'Ana Secretname', careerPath: 'frontend-development', experienceLevel: 'beginner' } })).email)
  ben = await loginCookie((await UserModel.create({ email: 'ben@example.com', passwordHash: await bcrypt.hash(PASSWORD, 4), profile: { fullName: 'Ben' } })).email)
})

after(async () => {
  server.close()
  fake.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

/* ---------- Career discovery ---------- */

describe('career discovery', () => {
  let draftId = ''

  test('the questionnaire is public and hides scoring weights', async () => {
    const res = await call('GET', '/discovery/questionnaire')
    assert.equal(res.status, 200)
    assert.equal(res.body.steps.length, questionnaire.length)
    assert.ok(!res.raw.includes('weights'))
    assert.equal((await call('GET', '/discovery/assessments')).status, 401)
  })

  test('starting gives one draft; answers are validated and saved step by step', async () => {
    useProvider(null)
    const first = await call('POST', '/discovery/assessments', { cookie: ana, body: {} })
    assert.equal(first.status, 201)
    draftId = first.body.assessment.id
    const again = await call('POST', '/discovery/assessments', { cookie: ana, body: {} })
    assert.equal(again.status, 200)
    assert.equal(again.body.assessment.id, draftId)

    let res = await call('PATCH', `/discovery/assessments/${draftId}`, { cookie: ana, body: { answers: { interests: ['data', 'intelligent'], problems: ['patterns'] }, step: 1 } })
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.assessment.answers.interests, ['data', 'intelligent'])
    assert.equal(res.body.assessment.step, 1)
    // Changing an earlier answer.
    res = await call('PATCH', `/discovery/assessments/${draftId}`, { cookie: ana, body: { answers: { problems: ['patterns', 'predict'] } } })
    assert.deepEqual(res.body.assessment.answers.problems, ['patterns', 'predict'])
    assert.deepEqual(res.body.assessment.answers.interests, ['data', 'intelligent'])

    for (const bad of [{ interests: ['flying'] }, { interests: ['data', 'logic', 'visual', 'games', 'security'] }, { experience: 'wizard' }, { hacker: 'x' }, { shortTermGoal: 'x'.repeat(301) }]) {
      const r = await call('PATCH', `/discovery/assessments/${draftId}`, { cookie: ana, body: { answers: bad } })
      assert.equal(r.status, 400, JSON.stringify(bad))
    }
    const incomplete = await call('POST', `/discovery/assessments/${draftId}/submit`, { cookie: ana })
    assert.equal(incomplete.status, 400)
    assert.ok(incomplete.body.error.fieldErrors.experience)
    assert.equal((await call('GET', `/discovery/assessments/${draftId}`, { cookie: ben })).status, 404)
  })

  test('without an AI provider, results come from CAIRN’s rules and say so', async () => {
    useProvider(null)
    await call('PATCH', `/discovery/assessments/${draftId}`, { cookie: ana, body: { answers: dataAnswers } })
    const res = await call('POST', `/discovery/assessments/${draftId}/submit`, { cookie: ana })
    assert.equal(res.status, 200)
    const r = res.body.result
    assert.equal(r.source, 'rules')
    assert.equal(r.aiStatus, 'not-configured')
    assert.ok(['data-science', 'ai-machine-learning'].includes(r.primary.career), r.primary.career)
    assert.ok(r.alternatives.length >= 2)
    assert.ok(r.alternatives.every((a: { career: string }) => a.career !== r.primary.career))
    assert.ok(r.primary.why.includes(r.primary.title))
    assert.ok(r.primary.existingSkills.includes('Python'))
    assert.ok(r.nextSteps.topics.length > 0 && r.nextSteps.topics.every((t: { career: string }) => t.career === r.primary.career))
    assert.ok(r.nextSteps.resources.every((x: { url: string }) => x.url.startsWith('https://')))
    assert.equal(r.ranking.length, 13)
    assert.ok(r.answerSummary.some((a: { answer: string }) => a.answer.includes('Working with data and numbers')))
    assert.equal(await AIUsageModel.countDocuments(), 0)
    // Submitting twice returns the same result.
    const again = await call('POST', `/discovery/assessments/${draftId}/submit`, { cookie: ana })
    assert.equal(again.body.result.id, r.id)
    assert.equal((await call('PATCH', `/discovery/assessments/${draftId}`, { cookie: ana, body: { answers: { experience: 'student' } } })).status, 409)
  })

  test('a different profile of answers gives a different recommendation', async () => {
    useProvider(null)
    const { body } = await call('POST', '/discovery/assessments', { cookie: ben, body: {} })
    await call('PATCH', `/discovery/assessments/${body.assessment.id}`, {
      cookie: ben,
      body: { answers: { ...dataAnswers, interests: ['visual', 'interfaces'], problems: ['usability'], skills: ['figma', 'html-css'], layer: 'front', focus: 'visual', output: 'build', approach: 'practical' } },
    })
    const res = await call('POST', `/discovery/assessments/${body.assessment.id}/submit`, { cookie: ben })
    assert.ok(['ui-ux-design', 'frontend-development'].includes(res.body.result.primary.career), res.body.result.primary.career)
  })

  test('with an AI provider, the reasons come from the AI and are validated', async () => {
    useProvider('openai-compatible')
    const start = await call('POST', '/discovery/assessments', { cookie: ana, body: { prefill: true } })
    assert.equal(start.status, 201)
    assert.equal(start.body.assessment.answers.weeklyHours, '10-20')
    const res = await call('POST', `/discovery/assessments/${start.body.assessment.id}/submit`, { cookie: ana })
    const r = res.body.result
    assert.equal(r.source, 'ai')
    assert.equal(r.aiStatus, 'used')
    assert.ok(r.primary.why.startsWith('You chose to work with data'))
    // The AI only ever saw the shortlist; the request carried the learner's answers, not their identity.
    const sent = requests.at(-1)!.body
    const payload = JSON.parse(sent.messages.at(-1).content)
    assert.ok(payload.shortlist.length <= 6 && payload.shortlist.some((s: { slug: string }) => s.slug === r.primary.career))
    assert.ok(payload.answers.some((a: { answer: string }) => a.answer.includes('Python')))
    assert.ok(!JSON.stringify(sent).includes('ana@example.com') && !JSON.stringify(sent).includes('Secretname'))
    assert.equal(sent.response_format, undefined) // openai-compatible: no JSON mode assumed
    const usage = await AIUsageModel.findOne({ feature: 'career-discovery' }).lean()
    assert.equal(usage!.status, 'success')
    assert.equal(usage!.totalTokens, 160)
    assert.equal(usage!.estimatedCostUsd, null) // no prices configured
  })

  test('malformed or out-of-list AI replies fall back to the rules, and can be explained later', async () => {
    for (const b of ['bad-json', 'wrong-career'] as const) {
      useProvider('openai-compatible')
      behaviour = b
      const start = await call('POST', '/discovery/assessments', { cookie: ben, body: { prefill: true } })
      const res = await call('POST', `/discovery/assessments/${start.body.assessment.id}/submit`, { cookie: ben })
      assert.equal(res.body.result.source, 'rules', b)
      assert.equal(res.body.result.aiStatus, 'invalid', b)
      if (b === 'wrong-career') {
        behaviour = 'ok'
        const explained = await call('POST', `/discovery/assessments/${start.body.assessment.id}/explain`, { cookie: ben })
        assert.equal(explained.body.result.source, 'ai')
        assert.equal(explained.body.result.id, res.body.result.id)
      }
    }
  })

  test('history lists every assessment with its result, newest first', async () => {
    const res = await call('GET', '/discovery/assessments', { cookie: ana })
    assert.equal(res.body.assessments.length, 2)
    assert.equal(res.body.assessments[0].result.source, 'ai')
    assert.equal(res.body.assessments[1].result.source, 'rules')
    assert.equal(res.body.assessments[0].answers, undefined)
  })
})

/* ---------- Learning assistant ---------- */

describe('learning assistant', () => {
  let convo = ''

  test('without a provider: status says so and nothing is stored', async () => {
    useProvider(null)
    const status = await call('GET', '/ai/status', { cookie: ana })
    assert.equal(status.body.available, false)
    const created = await call('POST', '/assistant/conversations', { cookie: ana, body: {} })
    assert.equal(created.status, 201)
    convo = created.body.conversation.id
    const res = await call('POST', `/assistant/conversations/${convo}/messages`, { cookie: ana, body: { content: 'Explain closures' } })
    assert.equal(res.status, 503)
    assert.equal(res.body.error.code, 'AI_NOT_CONFIGURED')
    assert.equal(await AIMessageModel.countDocuments({}), 0)
  })

  test('messages get real provider replies, stored with the context used', async () => {
    useProvider('openai-compatible', { AI_DAILY_MESSAGES_PER_USER: '5' })
    const status = await call('GET', '/ai/status', { cookie: ana })
    assert.equal(status.body.available, true)
    assert.ok(!status.raw.includes(KEY) && !status.raw.includes(fakeUrl))
    const topic = await call('POST', '/assistant/conversations', { cookie: ana, body: { mode: 'explain', context: { career: 'frontend-development', topicKey: 'css-grid' } } })
    assert.equal(topic.body.conversation.title, 'Topic: CSS Grid')
    convo = topic.body.conversation.id
    const res = await call('POST', `/assistant/conversations/${convo}/messages`, { cookie: ana, body: { content: 'How do grid areas work?', mode: 'explain' } })
    assert.equal(res.status, 200)
    const [mine, reply] = res.body.messages
    assert.equal(mine.role, 'user')
    assert.equal(reply.role, 'assistant')
    assert.ok(reply.content.includes('```js'))
    assert.ok(reply.contextUsed.includes('Roadmap topic: CSS Grid'))
    const sent = requests.at(-1)!.body
    const system = sent.messages[0].content
    assert.ok(system.includes('"CSS Grid"') && system.includes('CAIRN library resources for this topic'))
    assert.ok(system.includes('Experience: a beginner'))
    assert.ok(!JSON.stringify(sent).includes('ana@example.com') && !JSON.stringify(sent).includes('Secretname'))
    assert.equal(sent.max_tokens, 1500)
  })

  test('history is sent within limits and conversations persist', async () => {
    const res = await call('POST', `/assistant/conversations/${convo}/messages`, { cookie: ana, body: { content: 'And with named lines?', mode: 'explain' } })
    assert.ok(res.body.messages[1].content.includes('Turns seen: 3'))
    const loaded = await call('GET', `/assistant/conversations/${convo}`, { cookie: ana })
    assert.equal(loaded.body.messages.length, 4)
    assert.equal(loaded.body.conversation.messageCount, 4)
    const list = await call('GET', '/assistant/conversations', { cookie: ana })
    assert.equal(list.body.conversations[0].id, convo)
    assert.ok(list.body.conversations[0].preview.startsWith('Answer'))
  })

  test('a default title comes from the first message; rename and delete work', async () => {
    const plain = await call('POST', '/assistant/conversations', { cookie: ana, body: {} })
    assert.equal(plain.body.conversation.title, 'New conversation')
    const res = await call('POST', `/assistant/conversations/${plain.body.conversation.id}/messages`, { cookie: ana, body: { content: 'What is a JavaScript promise?' } })
    assert.equal(res.body.conversation.title, 'What is a JavaScript promise?')
    const renamed = await call('PATCH', `/assistant/conversations/${plain.body.conversation.id}`, { cookie: ana, body: { title: 'Promises' } })
    assert.equal(renamed.body.conversation.title, 'Promises')
    assert.equal((await call('DELETE', `/assistant/conversations/${plain.body.conversation.id}`, { cookie: ana })).status, 204)
    assert.equal(await AIMessageModel.countDocuments({ conversation: plain.body.conversation.id }), 0)
  })

  test('quiz mistakes and projects are retrieved as context, only from the learner’s own records', async () => {
    const start = await call('POST', '/quizzes/javascript-fundamentals/attempts', { cookie: ana })
    const attemptId = start.body.attempt.id
    await call('POST', `/quiz-attempts/${attemptId}/submit`, { cookie: ana, body: { answers: [] } })
    const c = await call('POST', '/assistant/conversations', { cookie: ana, body: { mode: 'revision', context: { quizAttemptId: attemptId } } })
    assert.ok(c.body.conversation.title.startsWith('Review:'))
    const res = await call('POST', `/assistant/conversations/${c.body.conversation.id}/messages`, { cookie: ana, body: { content: 'Why was I wrong?', mode: 'revision' } })
    assert.ok(requests.at(-1)!.body.messages[0].content.includes('Questions answered incorrectly'))
    assert.ok(res.body.messages[1].contextUsed.some((l: string) => l.startsWith('Quiz attempt')))

    // Ben cannot point a conversation at Ana's attempt or at a project he hasn't started.
    const stolen = await call('POST', '/assistant/conversations', { cookie: ben, body: { context: { quizAttemptId: attemptId, projectSlug: 'responsive-product-landing-page' } } })
    assert.equal(stolen.body.conversation.context.quizAttemptId, null)
    assert.equal(stolen.body.conversation.context.projectSlug, null)

    await call('POST', '/projects/responsive-product-landing-page/workspace', { cookie: ana, body: { start: true } })
    const p = await call('POST', '/assistant/conversations', { cookie: ana, body: { mode: 'project', context: { projectSlug: 'responsive-product-landing-page' } } })
    await call('POST', `/assistant/conversations/${p.body.conversation.id}/messages`, { cookie: ana, body: { content: 'Where do I start?', mode: 'project' } })
    const system = requests.at(-1)!.body.messages[0].content
    assert.ok(system.includes('Responsive product landing page') && system.includes('Current milestone'))
    assert.ok(system.includes('do not write the finished solution'))
  })

  test('daily allowance and message length are enforced', async () => {
    const res = await call('POST', `/assistant/conversations/${convo}/messages`, { cookie: ana, body: { content: 'One more?' } })
    assert.equal(res.status, 429)
    assert.equal(res.body.error.code, 'AI_DAILY_LIMIT')
    useProvider('openai-compatible', { AI_MAX_INPUT_CHARS: '200' })
    const long = await call('POST', `/assistant/conversations/${convo}/messages`, { cookie: ben, body: { content: 'x'.repeat(201) } })
    assert.equal(long.status, 404) // not his conversation
    const own = await call('POST', '/assistant/conversations', { cookie: ben, body: {} })
    const tooLong = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: ben, body: { content: 'x'.repeat(201) } })
    assert.equal(tooLong.status, 400)
  })

  test('provider errors become safe messages and are recorded', async () => {
    const own = await call('POST', '/assistant/conversations', { cookie: ben, body: {} })
    const path = `/assistant/conversations/${own.body.conversation.id}/messages`
    for (const [b, status] of [['rate-limited', 503], ['server-error', 503], ['auth', 503]] as const) {
      useProvider('openai-compatible')
      behaviour = b
      const res = await call('POST', path, { cookie: ben, body: { content: 'Hello' } })
      assert.equal(res.status, status, b)
      assert.ok(!res.raw.includes('Invalid API key') && !res.raw.includes('boom'))
    }
    useProvider('openai-compatible', { AI_TIMEOUT_MS: '2000' })
    behaviour = 'slow'
    const slow = await call('POST', path, { cookie: ben, body: { content: 'Hello' } })
    assert.equal(slow.status, 504)
    assert.equal(await AIMessageModel.countDocuments({ conversation: own.body.conversation.id }), 0)
    const errors = await AIUsageModel.find({ status: 'error', feature: 'assistant' }).lean()
    assert.deepEqual(errors.map((e) => e.errorCode).sort(), ['auth', 'rate-limited', 'timeout', 'unavailable'])
  })

  test('the Gemini adapter speaks Gemini’s API and maps its usage', async () => {
    useProvider('gemini', { AI_PRICE_INPUT_PER_MTOK: '1', AI_PRICE_OUTPUT_PER_MTOK: '2' })
    const cara = await signIn('cara@example.com')
    const own = await call('POST', '/assistant/conversations', { cookie: cara, body: {} })
    const res = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: cara, body: { content: 'Hi there' } })
    assert.equal(res.status, 200)
    const sent = requests.at(-1)!
    assert.ok(sent.path.includes('/models/test-model:generateContent'))
    assert.equal(sent.body.contents[0].role, 'user')
    const usage = await AIUsageModel.findOne({ provider: 'gemini' }).lean()
    assert.equal(usage!.inputTokens, 90)
    assert.equal(usage!.outputTokens, 30)
    assert.equal(usage!.estimatedCostUsd, (90 * 1 + 30 * 2) / 1_000_000)
  })

  test('GEMINI_API_KEY alone turns on Gemini with the default model; the key never leaves the server', async () => {
    useProvider(null)
    Object.assign(process.env, { GEMINI_API_KEY: KEY, AI_BASE_URL: fakeUrl })
    const { DEFAULT_GEMINI_MODEL, aiConfig } = await import('../src/modules/ai/config.js')
    assert.equal(aiConfig()?.provider, 'gemini')
    assert.equal(aiConfig()?.model, DEFAULT_GEMINI_MODEL)
    const dana = await signIn('dana@example.com')
    const status = await call('GET', '/ai/status', { cookie: dana })
    assert.equal(status.body.available, true)
    const own = await call('POST', '/assistant/conversations', { cookie: dana, body: {} })
    const res = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: dana, body: { content: 'What is a closure?' } })
    assert.equal(res.status, 200)
    const sent = requests.at(-1)!
    assert.ok(sent.path.includes(`/models/${DEFAULT_GEMINI_MODEL}:generateContent`))
    assert.equal(sent.headers['x-goog-api-key'], KEY)
    assert.ok(!JSON.stringify(sent.body).includes(KEY), 'key only in the header')
    behaviour = 'overloaded-once'
    const before = requests.length
    const retried = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: dana, body: { content: 'And with let?' } })
    assert.equal(retried.status, 200, 'a single 503 overload is retried once')
    assert.equal(requests.length - before, 2)
    behaviour = 'rate-limited'
    const beforeQuota = requests.length
    const busy = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: dana, body: { content: 'Again please' } })
    assert.equal(busy.status, 503)
    assert.match(busy.body.error.message, /busy/)
    assert.equal(requests.length - beforeQuota, 1, 'quota errors (429) are never retried')
    behaviour = 'ok'
    process.env.GEMINI_API_KEY = 'AIza-wrong-key'
    const badKey = await call('POST', `/assistant/conversations/${own.body.conversation.id}/messages`, { cookie: dana, body: { content: 'Still there?' } })
    assert.equal(badKey.status, 503)
    assert.match(badKey.body.error.message, /credentials/, 'a rejected key is reported as a settings problem, not a bad question')
    assert.ok(!badKey.raw.includes('AIza-wrong-key'))
    for (const r of [status, res, busy]) assert.ok(!r.raw.includes(KEY))
    delete process.env.GEMINI_API_KEY
  })

  test('conversations are private to their owner', async () => {
    for (const [method, body] of [['GET'], ['PATCH', { title: 'Mine now' }], ['DELETE'], ['POST', { content: 'hi' }]] as const) {
      const path = method === 'POST' ? `/assistant/conversations/${convo}/messages` : `/assistant/conversations/${convo}`
      assert.equal((await call(method, path, { cookie: ben, body })).status, 404, method)
    }
    const list = await call('GET', '/assistant/conversations', { cookie: ben })
    assert.ok(list.body.conversations.every((c: { id: string }) => c.id !== convo))
    assert.equal((await call('GET', '/assistant/conversations')).status, 401)
  })

  test('suggestions come from the learner’s own data', async () => {
    useProvider(null)
    const res = await call('GET', '/assistant/suggestions?career=frontend-development&topic=css-grid', { cookie: ana })
    assert.ok(res.body.suggestions.some((s: { label: string }) => s.label === 'Explain CSS Grid'))
    assert.ok(res.body.suggestions.some((s: { mode: string }) => s.mode === 'interview'))
  })

  test('usage: learners see their own totals; the full report is admin-only', async () => {
    const mine = await call('GET', '/ai/usage', { cookie: ana })
    assert.ok(mine.body.features.some((f: { feature: string }) => f.feature === 'assistant'))
    assert.ok(!mine.raw.includes('estimatedCost'))
    assert.equal((await call('GET', '/admin/ai/usage', { cookie: ana })).status, 403)
    const admin = await signIn('admin@example.com', {}, 'admin')
    const report = await call('GET', '/admin/ai/usage', { cookie: admin })
    assert.equal(report.status, 200)
    assert.ok(report.body.usage.length > 0)
    assert.ok(!report.raw.includes(KEY))
  })
})
