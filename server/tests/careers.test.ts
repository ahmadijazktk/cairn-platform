/**
 * Career catalogue, roadmap and progress API tests against a real MongoDB
 * (its own database, so it can run alongside the other suites).
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_CAREERS_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_careers'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { careerContent } = await import('../src/content/index.js')
const { validateContent } = await import('../src/content/validateContent.js')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { computeProgress } = await import('../src/modules/careers/progress.service.js')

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

const { default: bcrypt } = await import('bcrypt')
const { UserModel } = await import('../src/modules/users/user.model.js')
const PASSWORD = 'trail-head-42'
let passwordHash = ''

/**
 * Creates a learner directly (registration is rate limited to 10 an hour and
 * is covered by auth.test.ts), then signs in through the real login endpoint.
 */
async function register(email: string, careerPath = '') {
  passwordHash ||= await bcrypt.hash(PASSWORD, 4)
  await UserModel.create({ email, passwordHash, profile: { fullName: 'Test Learner', careerPath: careerPath || null } })
  const res = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
  assert.equal(res.status, 200)
  return res.cookie
}

const frontend = careerContent.find((career) => career.slug === 'frontend-development')!
const firstStage = frontend.roadmap.stages[0]
const firstStageRequired = firstStage.topics.filter((topic) => !topic.optional)
const allRequired = frontend.roadmap.stages.flatMap((stage) => stage.topics.filter((topic) => !topic.optional))

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  const report = await syncCatalog()
  assert.equal(report.created.length, 13)
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('content', () => {
  test('authored content is valid', () => {
    assert.deepEqual(validateContent(careerContent), [])
  })

  test('a second sync changes nothing', async () => {
    const report = await syncCatalog()
    assert.equal(report.unchanged.length, 13)
  })
})

describe('career catalogue (public)', () => {
  test('lists all 13 career paths with roadmap statistics', async () => {
    const res = await call('GET', '/careers')
    assert.equal(res.status, 200)
    assert.equal(res.body.careers.length, 13)
    const first = res.body.careers[0]
    assert.equal(first.slug, 'frontend-development')
    assert.equal(first.roadmap.stageCount, frontend.roadmap.stages.length)
    assert.equal(first.roadmap.topicCount, allRequired.length)
    assert.equal(first.roadmap.requiredHours, allRequired.reduce((sum, topic) => sum + topic.hours, 0))
  })

  test('returns career details with a roadmap outline', async () => {
    const res = await call('GET', '/careers/cybersecurity')
    assert.equal(res.status, 200)
    const career = res.body.career
    assert.equal(career.title, 'Cybersecurity')
    for (const field of ['overview', 'dayToDay', 'responsibilities', 'prerequisites', 'roles', 'technologies']) {
      assert.ok(career[field]?.length, `${field} should be present`)
    }
    assert.ok(career.outline.length >= 5)
    assert.ok(career.outline[0].topics[0].title)
  })

  test('unknown career paths are 404', async () => {
    assert.equal((await call('GET', '/careers/astronaut')).status, 404)
    assert.equal((await call('GET', '/roadmaps/astronaut')).status, 404)
  })

  test('returns a full roadmap with topic detail', async () => {
    const res = await call('GET', '/roadmaps/frontend-development')
    assert.equal(res.status, 200)
    const topic = res.body.roadmap.stages[0].topics[1]
    assert.equal(topic.key, 'html-fundamentals')
    for (const field of ['summary', 'why', 'outcome']) assert.ok(topic[field])
    assert.deepEqual(topic.prerequisites, ['how-the-web-works'])
    assert.ok(topic.concepts.length > 0)
    assert.ok(topic.hours > 0)
    const stage = res.body.roadmap.stages[0]
    for (const field of ['objectives', 'skills', 'technologies', 'exercises', 'outcomes']) assert.ok(stage[field].length)
    assert.ok(stage.checkpoint)
  })
})

describe('primary career path', () => {
  test('requires sign-in', async () => {
    assert.equal((await call('PUT', '/careers/primary', { body: { slug: 'devops' } })).status, 401)
  })

  test('can be selected, changed and cleared', async () => {
    const cookie = await register('primary@example.com')
    let res = await call('PUT', '/careers/primary', { cookie, body: { slug: 'data-science' } })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.profile.careerPath, 'data-science')

    res = await call('PUT', '/careers/primary', { cookie, body: { slug: 'devops' } })
    assert.equal(res.body.user.profile.careerPath, 'devops')
    const me = await call('GET', '/auth/me', { cookie })
    assert.equal(me.body.user.profile.careerPath, 'devops')

    res = await call('PUT', '/careers/primary', { cookie, body: { slug: null } })
    assert.equal(res.body.user.profile.careerPath, null)
  })

  test('rejects unknown paths', async () => {
    const cookie = await register('primary-bad@example.com')
    const res = await call('PUT', '/careers/primary', { cookie, body: { slug: 'astronaut' } })
    assert.equal(res.status, 400)
  })

  test('changing path keeps progress on the previous roadmap', async () => {
    const cookie = await register('switcher@example.com', 'frontend-development')
    await call('PUT', '/progress/frontend-development/topics/how-the-web-works', { cookie })
    await call('PUT', '/careers/primary', { cookie, body: { slug: 'backend-development' } })
    const res = await call('GET', '/progress/frontend-development', { cookie })
    assert.equal(res.body.progress.overall.completed, 1)
    assert.equal(res.body.progress.isPrimary, false)
  })
})

describe('roadmap progress', () => {
  test('requires sign-in', async () => {
    assert.equal((await call('GET', '/progress/frontend-development')).status, 401)
    assert.equal((await call('PUT', '/progress/frontend-development/topics/how-the-web-works')).status, 401)
  })

  test('starts empty and points at the first topic', async () => {
    const cookie = await register('fresh@example.com', 'frontend-development')
    const { body } = await call('GET', '/progress/frontend-development', { cookie })
    const progress = body.progress
    assert.equal(progress.isPrimary, true)
    assert.equal(progress.overall.completed, 0)
    assert.equal(progress.overall.total, allRequired.length)
    assert.equal(progress.overall.percent, 0)
    assert.equal(progress.stagesCompleted, 0)
    assert.equal(progress.resume.topicKey, 'how-the-web-works')
    assert.equal(progress.currentStageKey, firstStage.key)
  })

  test('marks topics complete, idempotently, and undoes them', async () => {
    const cookie = await register('marker@example.com', 'frontend-development')
    let res = await call('PUT', '/progress/frontend-development/topics/html-fundamentals', { cookie })
    assert.equal(res.status, 200)
    assert.equal(res.body.progress.overall.completed, 1)
    const firstDate = res.body.progress.completedTopics[0].completedAt

    res = await call('PUT', '/progress/frontend-development/topics/html-fundamentals', { cookie })
    assert.equal(res.body.progress.overall.completed, 1)
    assert.equal(res.body.progress.completedTopics[0].completedAt, firstDate)

    res = await call('DELETE', '/progress/frontend-development/topics/html-fundamentals', { cookie })
    assert.equal(res.status, 200)
    assert.equal(res.body.progress.overall.completed, 0)
    // A reopened topic becomes the place to resume.
    assert.equal(res.body.progress.resume.topicKey, 'html-fundamentals')
  })

  test('rejects topics that are not in the roadmap', async () => {
    const cookie = await register('unknown-topic@example.com')
    const res = await call('PUT', '/progress/frontend-development/topics/kubernetes-fundamentals', { cookie })
    assert.equal(res.status, 404)
  })

  test('calculates stage and overall progress from required topics', async () => {
    const cookie = await register('calculator@example.com', 'frontend-development')
    const optional = frontend.roadmap.stages.flatMap((stage) => stage.topics).find((topic) => topic.optional)!
    await call('PUT', `/progress/frontend-development/topics/${optional.key}`, { cookie })
    // Completed last, so the learner resumes right after the first stage.
    for (const topic of firstStageRequired) {
      await call('PUT', `/progress/frontend-development/topics/${topic.key}`, { cookie })
    }

    const { body } = await call('GET', '/progress/frontend-development', { cookie })
    const progress = body.progress
    assert.equal(progress.stages[0].status, 'completed')
    assert.equal(progress.stagesCompleted, 1)
    assert.equal(progress.overall.completed, firstStageRequired.length)
    assert.equal(progress.overall.optionalCompleted, 1)
    assert.equal(progress.overall.percent, Math.floor((firstStageRequired.length / allRequired.length) * 100))
    assert.equal(progress.currentStageKey, frontend.roadmap.stages[1].key)
    assert.equal(progress.resume.topicKey, frontend.roadmap.stages[1].topics[0].key)
  })

  test('saves preferences and estimates a schedule from the remaining hours', async () => {
    const cookie = await register('pacer@example.com', 'frontend-development')
    let res = await call('PATCH', '/progress/frontend-development/preferences', {
      cookie,
      body: { startingLevel: 'some-knowledge', weeklyPace: '6-10' },
    })
    assert.equal(res.status, 200)
    const progress = res.body.progress
    assert.deepEqual(progress.preferences, { startingLevel: 'some-knowledge', weeklyPace: '6-10' })
    // Choosing a level never marks anything complete.
    assert.equal(progress.overall.completed, 0)
    assert.equal(progress.schedule.weeksMin, Math.ceil(progress.overall.remainingHours / 10))
    assert.equal(progress.schedule.weeksMax, Math.ceil(progress.overall.remainingHours / 6))

    res = await call('PATCH', '/progress/frontend-development/preferences', { cookie, body: { weeklyPace: 'lots' } })
    assert.equal(res.status, 400)
  })

  test('learners have independent progress and cannot touch each other’s', async () => {
    const alice = await register('alice@example.com', 'frontend-development')
    const bob = await register('bob@example.com', 'frontend-development')

    await call('PUT', '/progress/frontend-development/topics/how-the-web-works', { cookie: alice })
    await call('PUT', '/progress/frontend-development/topics/css-fundamentals', { cookie: bob })
    // Bob undoing a topic only ever affects Bob's own record.
    await call('DELETE', '/progress/frontend-development/topics/how-the-web-works', { cookie: bob })

    const a = (await call('GET', '/progress/frontend-development', { cookie: alice })).body.progress
    const b = (await call('GET', '/progress/frontend-development', { cookie: bob })).body.progress
    assert.deepEqual(a.completedTopics.map((c: { topicKey: string }) => c.topicKey), ['how-the-web-works'])
    assert.deepEqual(b.completedTopics.map((c: { topicKey: string }) => c.topicKey), ['css-fundamentals'])

    // There is no route that accepts another user's id.
    const sneaky = await call('PUT', '/progress/frontend-development/topics/flexbox', {
      cookie: bob,
      body: { user: 'someone-else' },
    })
    assert.equal(sneaky.status, 200)
    const aAfter = (await call('GET', '/progress/frontend-development', { cookie: alice })).body.progress
    assert.equal(aAfter.overall.completed, 1)
  })

  test('the dashboard shows the primary career and its real progress', async () => {
    const cookie = await register('dash@example.com', 'frontend-development')
    await call('PUT', '/progress/frontend-development/topics/how-the-web-works', { cookie })
    const today = new Date().toISOString().slice(0, 10)
    const { body } = await call('GET', `/dashboard?today=${today}`, { cookie })
    assert.equal(body.career.slug, 'frontend-development')
    assert.equal(body.roadmap.overall.completed, 1)
    assert.equal(body.roadmap.resume.topicKey, 'html-fundamentals')
    assert.equal(body.roadmap.currentStage.title, firstStage.title)

    const list = await call('GET', '/progress', { cookie })
    assert.equal(list.body.progress[0].careerSlug, 'frontend-development')
  })

  test('the dashboard has no roadmap without a primary path', async () => {
    const cookie = await register('nodash@example.com')
    const today = new Date().toISOString().slice(0, 10)
    const { body } = await call('GET', `/dashboard?today=${today}`, { cookie })
    assert.equal(body.career, null)
    assert.equal(body.roadmap, null)
  })
})

describe('content changes and existing progress', () => {
  test('renamed topics keep their completions through formerKeys', () => {
    const roadmap = {
      stages: [
        {
          key: 's',
          topics: [{ key: 'new-name', title: 'T', hours: 2, optional: false, formerKeys: ['old-name'] }],
        },
      ],
    }
    const progress = computeProgress(roadmap as never, {
      completedTopics: [
        { topicKey: 'old-name', completedAt: new Date() },
        { topicKey: 'removed-topic', completedAt: new Date() },
      ],
      startingLevel: null,
      weeklyPace: null,
      lastTopicKey: null,
      lastActivityAt: null,
    } as never)
    assert.equal(progress.overall.completed, 1)
    assert.equal(progress.retiredCompletions, 1)
  })

  test('the sync refuses to drop topics learners completed, unless retired', async () => {
    const cookie = await register('guard@example.com', 'qa-software-testing')
    await call('PUT', '/progress/qa-software-testing/topics/why-testing', { cookie })

    const qa = careerContent.find((career) => career.slug === 'qa-software-testing')!
    const withoutTopic = (retired: string[]) =>
      careerContent.map((career) =>
        career !== qa
          ? career
          : {
              ...career,
              roadmap: {
                ...career.roadmap,
                retiredTopicKeys: retired,
                stages: career.roadmap.stages.map((stage, i) =>
                  i === 0 ? { ...stage, topics: stage.topics.filter((topic) => topic.key !== 'why-testing') } : stage,
                ),
              },
            },
      )

    // Prerequisites pointing at the removed topic would fail validation; drop them for this test.
    const strip = (careers: typeof careerContent) =>
      careers.map((career) => ({
        ...career,
        roadmap: {
          ...career.roadmap,
          stages: career.roadmap.stages.map((stage) => ({
            ...stage,
            topics: stage.topics.map((topic) => ({
              ...topic,
              prerequisites: (topic.prerequisites ?? []).filter((key) => key !== 'why-testing' || career.slug !== qa.slug),
            })),
          })),
        },
      }))

    const blocked = await syncCatalog(strip(withoutTopic([])))
    assert.deepEqual(blocked.blocked.map((item) => item.slug), ['qa-software-testing'])
    let progress = (await call('GET', '/progress/qa-software-testing', { cookie })).body.progress
    assert.equal(progress.overall.completed, 1)

    const allowed = await syncCatalog(strip(withoutTopic(['why-testing'])))
    assert.deepEqual(allowed.blocked, [])
    progress = (await call('GET', '/progress/qa-software-testing', { cookie })).body.progress
    assert.equal(progress.overall.completed, 0)
    assert.equal(progress.retiredCompletions, 1)

    // Restore the real content for any later tests.
    await syncCatalog()
  })
})
