/**
 * Quizzes, attempts, grading, history, insights and the roadmap and dashboard
 * integrations, against a real MongoDB (its own database).
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_QUIZZES_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_quizzes'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { careerContent } = await import('../src/content/index.js')
const { quizContent } = await import('../src/content/quizzes/index.js')
const { validateQuizzes } = await import('../src/content/quizzes/validateQuizzes.js')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncQuizzes } = await import('../src/modules/quizzes/quiz.sync.js')
const { QuizModel } = await import('../src/modules/quizzes/quiz.model.js')
const { isCorrect } = await import('../src/modules/quizzes/grading.js')
const { default: bcrypt } = await import('bcrypt')
const { UserModel } = await import('../src/modules/users/user.model.js')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>

async function call(method: string, path: string, options: { body?: unknown; cookie?: string | null } = {}) {
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null }
}

const PASSWORD = 'trail-head-42'
let passwordHash = ''
async function signIn(email: string, careerPath?: string) {
  passwordHash ||= await bcrypt.hash(PASSWORD, 4)
  await UserModel.create({ email, passwordHash, role: 'learner', profile: { fullName: 'Test Learner', ...(careerPath ? { careerPath } : {}) } })
  const res = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
  assert.equal(res.status, 200)
  return res.cookie
}

const js = quizContent.find((q) => q.slug === 'javascript-fundamentals')!
const multipleQuiz = quizContent.find((q) => q.slug !== 'javascript-fundamentals' && q.questions.some((x) => x.type === 'multiple' && x.answer.length > 1))!
type Sheet = { questionKey: string; selected: string[] }[]
const allCorrect = (quiz = js): Sheet => quiz.questions.map((x) => ({ questionKey: x.key, selected: x.answer }))
const wrongOption = (x: (typeof js)['questions'][number]) => x.options.find((o) => !x.answer.includes(o.key))!.key

const today = new Date().toISOString().slice(0, 10)
let ana: string | null = null
let ben: string | null = null

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  await syncResources()
  const report = await syncQuizzes()
  assert.equal(report.created, quizContent.length)
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  ana = await signIn('ana@example.com', 'frontend-development')
  ben = await signIn('ben@example.com')
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('quiz content', () => {
  test('authored quizzes are valid against the roadmaps', () => {
    assert.deepEqual(validateQuizzes(careerContent, quizContent), [])
  })

  test('a second sync changes nothing', async () => {
    const report = await syncQuizzes()
    assert.equal(report.unchanged, quizContent.length)
    assert.equal(report.created + report.updated, 0)
  })
})

describe('grading rules', () => {
  test('multiple select needs every correct option and no wrong one', () => {
    assert.equal(isCorrect('multiple', ['a', 'b'], ['a', 'b']), true)
    assert.equal(isCorrect('multiple', ['b', 'a'], ['a', 'b']), true)
    assert.equal(isCorrect('multiple', ['a'], ['a', 'b']), false)
    assert.equal(isCorrect('multiple', ['a', 'b', 'c'], ['a', 'b']), false)
    assert.equal(isCorrect('single', [], ['a']), false)
  })
})

describe('discovery', () => {
  test('requires sign-in', async () => {
    assert.equal((await call('GET', '/quizzes')).status, 401)
    assert.equal((await call('GET', '/quiz-attempts')).status, 401)
  })

  test('lists published quizzes with no answers anywhere', async () => {
    const res = await call('GET', '/quizzes', { cookie: ana })
    assert.equal(res.status, 200)
    assert.equal(res.body.total, quizContent.length)
    const text = JSON.stringify(res.body)
    assert.ok(!text.includes('"answer"') && !text.includes('"explanation"'))
    assert.ok(res.body.facets.technologies.includes('JavaScript'))
  })

  test('filters by career, technology, topic, level and kind', async () => {
    const byPath = await call('GET', '/quizzes?path=ui-ux-design', { cookie: ana })
    const uxSlugs = quizContent.filter((q) => q.careers.includes('ui-ux-design')).map((q) => q.slug)
    assert.ok(uxSlugs.includes('ux-research-foundations'))
    assert.deepEqual(byPath.body.quizzes.map((q: { slug: string }) => q.slug), uxSlugs)
    const byTech = await call('GET', '/quizzes?tech=docker', { cookie: ana })
    assert.deepEqual(byTech.body.quizzes.map((q: { slug: string }) => q.slug), ['docker-containers'])
    const byTopic = await call('GET', '/quizzes?topic=frontend-development/async-javascript', { cookie: ana })
    assert.ok(byTopic.body.quizzes.some((q: { slug: string }) => q.slug === 'asynchronous-javascript'))
    assert.ok(byTopic.body.quizzes.every((q: { topics: { topicKey: string }[] }) => q.topics.some((t) => t.topicKey === 'async-javascript')))
    const byLevel = await call('GET', '/quizzes?level=intermediate', { cookie: ana })
    assert.ok(byLevel.body.quizzes.length > 0 && byLevel.body.quizzes.every((q: { difficulty: string }) => q.difficulty === 'intermediate'))
    const byKind = await call('GET', '/quizzes?kind=stage', { cookie: ana })
    assert.ok(byKind.body.quizzes.every((q: { stage: unknown }) => q.stage))
    assert.equal((await call('GET', '/quizzes?level=expert', { cookie: ana })).status, 400)
  })

  test('detail and questions never reveal answers; archived quizzes are hidden', async () => {
    const detail = await call('GET', `/quizzes/${js.slug}`, { cookie: ana })
    assert.equal(detail.status, 200)
    assert.equal(detail.body.quiz.questionCount, js.questions.length)
    assert.ok(detail.body.quiz.instructions.length > 0)
    const questions = await call('GET', `/quizzes/${js.slug}/questions`, { cookie: ana })
    assert.equal(questions.body.questions.length, js.questions.length)
    for (const x of questions.body.questions) assert.ok(!('answer' in x) && !('explanation' in x))
    assert.equal((await call('GET', '/quizzes/no-such-quiz', { cookie: ana })).status, 404)
  })
})

describe('attempts', () => {
  let attemptId = ''

  test('starting returns the questions without answers, and starting again resumes', async () => {
    const start = await call('POST', `/quizzes/${js.slug}/attempts`, { cookie: ana })
    assert.equal(start.status, 201)
    attemptId = start.body.attempt.id
    for (const x of start.body.attempt.questions) {
      assert.equal(x.answer, null)
      assert.equal(x.explanation, null)
    }
    const again = await call('POST', `/quizzes/${js.slug}/attempts`, { cookie: ana })
    assert.equal(again.status, 200)
    assert.equal(again.body.resumed, true)
    assert.equal(again.body.attempt.id, attemptId)
  })

  test('answers can be saved, changed and are restored on resume', async () => {
    const [first, second] = js.questions
    let res = await call('PUT', `/quiz-attempts/${attemptId}/answers`, { cookie: ana, body: { answers: [{ questionKey: first!.key, selected: [wrongOption(first!)] }] } })
    assert.equal(res.status, 200)
    res = await call('PUT', `/quiz-attempts/${attemptId}/answers`, {
      cookie: ana,
      body: { answers: [{ questionKey: first!.key, selected: first!.answer }, { questionKey: second!.key, selected: second!.answer }] },
    })
    assert.equal(res.body.saved, 2)
    const view = await call('GET', `/quiz-attempts/${attemptId}`, { cookie: ana })
    assert.equal(view.body.attempt.status, 'in-progress')
    assert.deepEqual(view.body.attempt.questions[0].selected, first!.answer)
    assert.equal(view.body.attempt.questions[0].answer, null)
  })

  test('invalid answers are refused', async () => {
    const single = js.questions.find((x) => x.type === 'single')!
    const bad = [
      [{ questionKey: 'not-a-question', selected: ['a'] }],
      [{ questionKey: single.key, selected: ['z'] }],
      [{ questionKey: single.key, selected: ['a', 'b'] }],
      [{ questionKey: single.key, selected: ['a'] }, { questionKey: single.key, selected: ['b'] }],
    ]
    for (const answers of bad) assert.equal((await call('PUT', `/quiz-attempts/${attemptId}/answers`, { cookie: ana, body: { answers } })).status, 400)
  })

  test('other users cannot see, change or submit an attempt', async () => {
    assert.equal((await call('GET', `/quiz-attempts/${attemptId}`, { cookie: ben })).status, 404)
    assert.equal((await call('PUT', `/quiz-attempts/${attemptId}/answers`, { cookie: ben, body: { answers: [] } })).status, 404)
    assert.equal((await call('POST', `/quiz-attempts/${attemptId}/submit`, { cookie: ben, body: {} })).status, 404)
    assert.equal((await call('DELETE', `/quiz-attempts/${attemptId}`, { cookie: ben })).status, 404)
    assert.equal((await call('GET', '/quiz-attempts/not-an-id', { cookie: ana })).status, 404)
    const benHistory = await call('GET', '/quiz-attempts', { cookie: ben })
    assert.equal(benHistory.body.attempts.length + benHistory.body.inProgress.length, 0)
  })

  test('submission is scored on the server, with explanations, and cannot be repeated', async () => {
    // Two right, two wrong, the rest left unanswered.
    const sheet: Sheet = js.questions.slice(0, 4).map((x, i) => ({ questionKey: x.key, selected: i < 2 ? x.answer : [wrongOption(x)] }))
    const res = await call('POST', `/quiz-attempts/${attemptId}/submit`, { cookie: ana, body: { answers: sheet, score: 100 } })
    assert.equal(res.status, 400, 'extra fields such as a client score are refused')
    const ok = await call('POST', `/quiz-attempts/${attemptId}/submit`, { cookie: ana, body: { answers: sheet } })
    assert.equal(ok.status, 200)
    const { attempt, attemptNumber, revision } = ok.body
    assert.equal(attempt.status, 'submitted')
    assert.deepEqual(attempt.score, { correct: 2, total: js.questions.length, percent: Math.round((2 / js.questions.length) * 100) })
    assert.equal(attempt.passed, false)
    assert.equal(attemptNumber, 1)
    for (const x of attempt.questions) {
      assert.ok(x.explanation.length > 10)
      assert.ok(Array.isArray(x.answer))
    }
    assert.equal(attempt.questions.filter((x: { isCorrect: boolean }) => x.isCorrect).length, 2)
    assert.ok(revision.length > 0 && revision.every((t: { missed: number; resources: unknown[] }) => t.missed > 0 && Array.isArray(t.resources)))
    assert.equal((await call('POST', `/quiz-attempts/${attemptId}/submit`, { cookie: ana, body: {} })).status, 409)
    assert.equal((await call('PUT', `/quiz-attempts/${attemptId}/answers`, { cookie: ana, body: { answers: [] } })).status, 409)
    assert.equal((await call('DELETE', `/quiz-attempts/${attemptId}`, { cookie: ana })).status, 409)
  })

  test('multiple-select questions are graded as a whole', async () => {
    const quiz = multipleQuiz
    const multi = quiz.questions.find((x) => x.type === 'multiple' && x.answer.length > 1)!
    const start = await call('POST', `/quizzes/${quiz.slug}/attempts`, { cookie: ana })
    const partial = { questionKey: multi.key, selected: multi.answer.slice(0, 1) }
    const res = await call('POST', `/quiz-attempts/${start.body.attempt.id}/submit`, {
      cookie: ana,
      body: { answers: allCorrect(quiz).map((a) => (a.questionKey === multi.key ? partial : a)) },
    })
    const graded = res.body.attempt.questions.find((x: { key: string }) => x.key === multi.key)
    assert.equal(graded.isCorrect, false, 'only some of the correct options is not enough')
    assert.equal(res.body.attempt.score.correct, quiz.questions.length - 1)
  })

  test('a retake is a separate attempt and history keeps both', async () => {
    const start = await call('POST', `/quizzes/${js.slug}/attempts`, { cookie: ana })
    assert.equal(start.status, 201)
    assert.notEqual(start.body.attempt.id, attemptId)
    const res = await call('POST', `/quiz-attempts/${start.body.attempt.id}/submit`, { cookie: ana, body: { answers: allCorrect() } })
    assert.equal(res.body.attempt.score.percent, 100)
    assert.equal(res.body.attempt.passed, true)
    assert.equal(res.body.attemptNumber, 2)

    const history = await call('GET', `/quiz-attempts?quiz=${js.slug}`, { cookie: ana })
    assert.equal(history.body.attempts.length, 2)
    assert.deepEqual(history.body.attempts.map((a: { attemptNumber: number }) => a.attemptNumber), [2, 1])
    const first = await call('GET', `/quiz-attempts/${attemptId}`, { cookie: ana })
    assert.equal(first.body.attempt.score.correct, 2, 'the first attempt is unchanged')

    const detail = await call('GET', `/quizzes/${js.slug}`, { cookie: ana })
    assert.equal(detail.body.progress.attempts, 2)
    assert.equal(detail.body.progress.best, 100)
    assert.equal(detail.body.progress.passed, true)
  })

  test('an in-progress attempt can be discarded', async () => {
    const start = await call('POST', '/quizzes/git-version-control/attempts', { cookie: ana })
    assert.equal((await call('DELETE', `/quiz-attempts/${start.body.attempt.id}`, { cookie: ana })).status, 204)
    assert.equal((await call('GET', `/quiz-attempts/${start.body.attempt.id}`, { cookie: ana })).status, 404)
  })

  test('editing or archiving a quiz does not change past reviews', async () => {
    const before = await call('GET', `/quiz-attempts/${attemptId}`, { cookie: ana })
    await QuizModel.updateOne({ slug: js.slug }, { $set: { 'questions.0.prompt': 'Changed wording', status: 'archived' } })
    await QuizModel.updateOne({ slug: js.slug }, { $pop: { questions: 1 } })
    const afterEdit = await call('GET', `/quiz-attempts/${attemptId}`, { cookie: ana })
    assert.deepEqual(afterEdit.body.attempt, before.body.attempt)
    assert.equal((await call('POST', `/quizzes/${js.slug}/attempts`, { cookie: ana })).status, 404)
    await QuizModel.updateOne({ slug: js.slug }, { $set: { contentHash: null } })
    await syncQuizzes()
    assert.equal((await QuizModel.findOne({ slug: js.slug }).lean())!.status, 'published')
  })
})

describe('insights, roadmap and dashboard', () => {
  test('insights come only from the learner’s own answers', async () => {
    const empty = await call('GET', '/quiz-attempts/insights', { cookie: ben })
    assert.equal(empty.body.attempts, 0)
    assert.deepEqual(empty.body.topics, [])
    assert.deepEqual(empty.body.suggestions, [])

    // Ben misses the same async question twice.
    const asyncQuiz = quizContent.find((q) => q.slug === 'asynchronous-javascript')!
    const target = asyncQuiz.questions[0]!
    for (let i = 0; i < 2; i++) {
      const start = await call('POST', `/quizzes/${asyncQuiz.slug}/attempts`, { cookie: ben })
      const answers = allCorrect(asyncQuiz).map((a) => (a.questionKey === target.key ? { ...a, selected: [wrongOption(target)] } : a))
      await call('POST', `/quiz-attempts/${start.body.attempt.id}/submit`, { cookie: ben, body: { answers } })
    }
    const res = await call('GET', '/quiz-attempts/insights', { cookie: ben })
    assert.equal(res.body.attempts, 2)
    assert.equal(res.body.quizzesTaken, 1)
    const topic = res.body.topics.find((t: { topicKey: string }) => t.topicKey === target.topic.split('/')[1])
    const expectedTotal = asyncQuiz.questions.filter((x) => x.topic === target.topic).length
    assert.equal(topic.total, expectedTotal)
    assert.equal(topic.correct, expectedTotal - 1)
    assert.equal(res.body.repeatedMistakes.length, 1)
    assert.equal(res.body.repeatedMistakes[0].questionKey, target.key)
    assert.equal(res.body.repeatedMistakes[0].times, 2)
    assert.ok(res.body.suggestions.some((s: string) => s.includes('missed 2 times')))
    assert.ok(res.body.technologies.some((t: { technology: string; attempts: number }) => t.technology === 'JavaScript' && t.attempts === 2))
  })

  test('roadmap shows quizzes per topic and stage with the learner’s results', async () => {
    const res = await call('GET', '/quizzes/roadmap/frontend-development', { cookie: ana })
    assert.equal(res.status, 200)
    assert.ok(res.body.stages['web-foundations'].some((q: { slug: string }) => q.slug === 'frontend-web-foundations-check'))
    assert.ok(res.body.topics['async-javascript'].some((q: { slug: string; questions: number }) => q.slug === 'asynchronous-javascript' && q.questions > 0))
    assert.equal(res.body.progress[js.slug].attempts, 2)
    assert.ok(Object.values(res.body.topicResults).length > 0)
    assert.equal((await call('GET', '/quizzes/roadmap/not-a-career', { cookie: ana })).status, 404)
    const empty = await call('GET', '/quizzes/roadmap/frontend-development', { cookie: ben })
    assert.equal(empty.body.progress[js.slug], undefined)
  })

  test('dashboard counts match the stored attempts', async () => {
    const res = await call('GET', `/dashboard?today=${today}`, { cookie: ana })
    assert.equal(res.status, 200)
    const quizzes = res.body.quizzes
    assert.equal(quizzes.attempts, 3)
    assert.equal(quizzes.completed, 2)
    assert.equal(quizzes.recent.length, 3)
    assert.equal(quizzes.bestRecent.score.percent, 100)
    assert.ok(quizzes.recommended.every((q: { careers: string[]; slug: string }) => q.careers.includes('frontend-development') && q.slug !== js.slug))
    const fresh = await call('GET', `/dashboard?today=${today}`, { cookie: await signIn('cara@example.com') })
    assert.equal(fresh.body.quizzes.attempts, 0)
    assert.equal(fresh.body.quizzes.bestRecent, null)
    assert.deepEqual(fresh.body.quizzes.needsRevision, [])
  })
})
