/**
 * Dashboard, goals and study-session API tests against a real MongoDB
 * (its own database, so it can run alongside auth.test.ts).
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_LEARNING_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_learning'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { addDays, serverToday, startOfWeek, toIsoDate } = await import('../src/lib/dates.js')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>

async function call(method: string, path: string, options: { body?: unknown; cookie?: string | null } = {}) {
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const text = await res.text()
  const setCookie = res.headers.get('set-cookie')
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: setCookie?.split(';')[0] ?? null }
}

async function register(email: string, careerPath = '') {
  const res = await call('POST', '/auth/register', {
    body: { fullName: 'Test Learner', email, password: 'trail-head-42', confirmPassword: 'trail-head-42', careerPath },
  })
  assert.equal(res.status, 201)
  return res.cookie
}

const today = toIsoDate(serverToday())
const daysAgo = (n: number) => toIsoDate(addDays(serverToday(), -n))

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('dashboard', () => {
  test('requires a session', async () => {
    assert.equal((await call('GET', `/dashboard?today=${today}`)).status, 401)
    assert.equal((await call('PUT', '/learning/goals', { body: { dailyMinutes: 30, weeklyMinutes: 120 } })).status, 401)
    assert.equal((await call('POST', '/learning/sessions', { body: {} })).status, 401)
  })

  test('requires a sensible local date', async () => {
    const cookie = await register('dates@example.com')
    assert.equal((await call('GET', '/dashboard', { cookie })).status, 400)
    assert.equal((await call('GET', '/dashboard?today=2020-01-01', { cookie })).status, 400)
    assert.equal((await call('GET', '/dashboard?today=2026-02-31', { cookie })).status, 400)
  })

  test('a new learner gets an honest, empty summary', async () => {
    const cookie = await register('new@example.com')
    const res = await call('GET', `/dashboard?today=${today}`, { cookie })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.email, 'new@example.com')
    const { learning } = res.body
    assert.deepEqual(learning.goals, { dailyMinutes: null, weeklyMinutes: null, daysPerWeek: null, weekly: { topics: null, lessons: null, quizzes: null, milestones: null }, paused: false })
    assert.equal(learning.todayMinutes, 0)
    assert.equal(learning.week.length, 7)
    assert.equal(learning.week[0].date, toIsoDate(startOfWeek(serverToday())))
    assert.deepEqual(learning.totals, { minutes: 0, sessions: 0, activeDays: 0 })
    assert.deepEqual(learning.recentSessions, [])
    assert.deepEqual(
      learning.milestones.map((m: { id: string }) => m.id),
      ['joined'],
    )
  })
})

describe('goals', () => {
  test('validates and saves goals, and can clear them', async () => {
    const cookie = await register('goals@example.com')
    const bad = await call('PUT', '/learning/goals', { cookie, body: { dailyMinutes: 2, weeklyMinutes: 99999 } })
    assert.equal(bad.status, 400)
    assert.ok(bad.body.error.fieldErrors.dailyMinutes)
    assert.ok(bad.body.error.fieldErrors.weeklyMinutes)

    const inverted = await call('PUT', '/learning/goals', { cookie, body: { dailyMinutes: 120, weeklyMinutes: 60 } })
    assert.equal(inverted.status, 400)

    const extra = await call('PUT', '/learning/goals', { cookie, body: { dailyMinutes: 30, weeklyMinutes: 150, role: 'admin' } })
    assert.equal(extra.status, 400)

    const ok = await call('PUT', '/learning/goals', { cookie, body: { dailyMinutes: 30, weeklyMinutes: 150 } })
    assert.equal(ok.status, 200)
    assert.deepEqual(ok.body.goals, { dailyMinutes: 30, weeklyMinutes: 150, daysPerWeek: null, weekly: { topics: null, lessons: null, quizzes: null, milestones: null }, paused: false })

    const dash = await call('GET', `/dashboard?today=${today}`, { cookie })
    assert.deepEqual(dash.body.learning.goals, { dailyMinutes: 30, weeklyMinutes: 150, daysPerWeek: null, weekly: { topics: null, lessons: null, quizzes: null, milestones: null }, paused: false })

    const cleared = await call('PUT', '/learning/goals', { cookie, body: { dailyMinutes: null, weeklyMinutes: null } })
    assert.deepEqual(cleared.body.goals, { dailyMinutes: null, weeklyMinutes: null, daysPerWeek: null, weekly: { topics: null, lessons: null, quizzes: null, milestones: null }, paused: false })
  })
})

describe('study sessions', () => {
  test('validates sessions', async () => {
    const cookie = await register('validate@example.com')
    const res = await call('POST', '/learning/sessions', { cookie, body: { date: '2026-13-01', minutes: 2.5, topic: '' } })
    assert.equal(res.status, 400)
    assert.ok(res.body.error.fieldErrors.date)
    assert.ok(res.body.error.fieldErrors.minutes)
    assert.ok(res.body.error.fieldErrors.topic)

    const future = await call('POST', '/learning/sessions', {
      cookie,
      body: { date: toIsoDate(addDays(serverToday(), 5)), minutes: 30, topic: 'Time travel' },
    })
    assert.equal(future.status, 400)
    const tooOld = await call('POST', '/learning/sessions', { cookie, body: { date: daysAgo(90), minutes: 30, topic: 'Old' } })
    assert.equal(tooOld.status, 400)
  })

  test('feeds real totals, today, the week and milestones', async () => {
    const cookie = await register('learner@example.com', 'data-science')
    const logged = await call('POST', '/learning/sessions', {
      cookie,
      body: { date: today, minutes: 45, topic: 'pandas basics' },
    })
    assert.equal(logged.status, 201)
    assert.equal(logged.body.session.careerPath, 'data-science')
    await call('POST', '/learning/sessions', { cookie, body: { date: today, minutes: 30, topic: 'SQL joins' } })
    await call('POST', '/learning/sessions', { cookie, body: { date: daysAgo(20), minutes: 20, topic: 'Python loops' } })

    const { learning } = (await call('GET', `/dashboard?today=${today}`, { cookie })).body
    assert.equal(learning.todayMinutes, 75)
    assert.equal(learning.weekMinutes, 75)
    assert.equal(learning.week.find((d: { date: string }) => d.date === today).minutes, 75)
    assert.deepEqual(learning.totals, { minutes: 95, sessions: 3, activeDays: 2 })
    assert.equal(learning.recentSessions[0].topic, 'SQL joins')
    assert.equal(learning.recentSessions.at(-1).topic, 'Python loops')

    const ids = learning.milestones.map((m: { id: string }) => m.id)
    assert.deepEqual(ids, ['hours-1', 'first-session', 'joined'])
    assert.equal(learning.milestones.find((m: { id: string }) => m.id === 'first-session').date, daysAgo(20))
    assert.equal(learning.milestones[0].date, today)
  })

  test('users only see and delete their own sessions', async () => {
    const alice = await register('alice@example.com')
    const bob = await register('bob@example.com')
    const { body } = await call('POST', '/learning/sessions', { cookie: alice, body: { date: today, minutes: 25, topic: 'CSS grid' } })
    const id = body.session.id

    const bobDash = await call('GET', `/dashboard?today=${today}`, { cookie: bob })
    assert.equal(bobDash.body.learning.totals.sessions, 0)

    assert.equal((await call('DELETE', `/learning/sessions/${id}`, { cookie: bob })).status, 404)
    assert.equal((await call('DELETE', '/learning/sessions/not-an-id', { cookie: alice })).status, 400)
    assert.equal((await call('DELETE', `/learning/sessions/${id}`, { cookie: alice })).status, 204)
    const after = await call('GET', `/dashboard?today=${today}`, { cookie: alice })
    assert.equal(after.body.learning.totals.sessions, 0)
  })
})
