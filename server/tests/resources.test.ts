/**
 * Learning resources, bookmarks, courses, enrollment and the admin content API,
 * against a real MongoDB (its own database, so it can run alongside the other
 * suites). No test reaches the internet: the link check is exercised only on
 * addresses the SSRF guard refuses before any request is made.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_RESOURCES_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_resources'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { careerContent } = await import('../src/content/index.js')
const { courseContent, resourceContent } = await import('../src/content/learning/index.js')
const { validateLearning } = await import('../src/content/learning/validateLearning.js')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncCourses } = await import('../src/modules/courses/course.sync.js')
const { ResourceModel } = await import('../src/modules/resources/resource.model.js')
const { checkLink } = await import('../src/modules/resources/linkCheck.js')
const { default: bcrypt } = await import('bcrypt')
const { UserModel } = await import('../src/modules/users/user.model.js')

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
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null }
}

const PASSWORD = 'trail-head-42'
let passwordHash = ''

/** Creates an account directly (registration is rate limited) and signs in through the real endpoint. */
async function signIn(email: string, role: 'learner' | 'admin' = 'learner') {
  passwordHash ||= await bcrypt.hash(PASSWORD, 4)
  await UserModel.create({ email, passwordHash, role, profile: { fullName: 'Test Learner' } })
  const res = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
  assert.equal(res.status, 200)
  return res.cookie
}

const publishedCount = resourceContent.length
const course = courseContent.find((c) => c.slug === 'javascript-fundamentals')!
const lessons = course.modules.flatMap((m) => m.lessons)

let ana: string | null = null
let ben: string | null = null
let admin: string | null = null

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  const resources = await syncResources()
  assert.equal(resources.created, publishedCount)
  const courses = await syncCourses()
  assert.equal(courses.created, courseContent.length)
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  ana = await signIn('ana@example.com')
  ben = await signIn('ben@example.com')
  admin = await signIn('admin@example.com', 'admin')
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('learning content', () => {
  test('authored resources and courses are valid and linked to real roadmap topics', () => {
    assert.deepEqual(validateLearning(careerContent, resourceContent, courseContent), [])
  })

  test('every roadmap topic (projects aside) has at least one resource', () => {
    const covered = new Set(resourceContent.flatMap((r) => r.topics))
    const missing = careerContent.flatMap((career) =>
      career.roadmap.stages.flatMap((stage) =>
        stage.topics.filter((t) => !t.key.startsWith('project-') && !covered.has(`${career.slug}/${t.key}`)).map((t) => `${career.slug}/${t.key}`),
      ),
    )
    assert.deepEqual(missing, [])
  })

  test('a second sync changes nothing', async () => {
    const resources = await syncResources()
    const courses = await syncCourses()
    assert.equal(resources.created + resources.updated + resources.archived, 0)
    assert.equal(courses.created + courses.updated + courses.archived, 0)
  })
})

describe('resource library', () => {
  test('lists published resources from MongoDB with facets', async () => {
    const res = await call('GET', '/resources')
    assert.equal(res.status, 200)
    assert.equal(res.body.total, publishedCount)
    assert.equal(res.body.items.length, 20)
    assert.equal(res.body.pageCount, Math.ceil(publishedCount / 20))
    const typeTotal = Object.values<number>(res.body.facets.type).reduce((sum, count) => sum + count, 0)
    assert.equal(typeTotal, publishedCount)
  })

  test('paginates without overlap', async () => {
    const first = await call('GET', '/resources?pageSize=10&page=1')
    const second = await call('GET', '/resources?pageSize=10&page=2')
    const a = first.body.items.map((i: { slug: string }) => i.slug)
    const b = second.body.items.map((i: { slug: string }) => i.slug)
    assert.equal(a.length, 10)
    assert.equal(b.length, 10)
    assert.equal(a.filter((slug: string) => b.includes(slug)).length, 0)
    assert.equal((await call('GET', '/resources?pageSize=51')).status, 400)
  })

  test('search matches title, provider, description and technologies', async () => {
    const res = await call('GET', '/resources?q=kubernetes&pageSize=50')
    assert.ok(res.body.total > 0)
    for (const item of res.body.items)
      assert.match(`${item.title} ${item.provider} ${item.description} ${item.technologies.join(' ')}`.toLowerCase(), /kubernetes/)
    const none = await call('GET', '/resources?q=zzqqxxnothing')
    assert.equal(none.body.total, 0)
    assert.deepEqual(none.body.items, [])
  })

  test('filters work on their own and combined', async () => {
    const expected = (pred: (r: (typeof resourceContent)[number]) => boolean) => resourceContent.filter(pred).length
    const video = await call('GET', '/resources?type=video')
    assert.equal(video.body.total, expected((r) => r.type === 'video'))
    const free = await call('GET', '/resources?price=free')
    assert.equal(free.body.total, expected((r) => r.pricing === 'free'))
    const hindi = await call('GET', '/resources?lang=hi')
    assert.equal(hindi.body.total, expected((r) => r.language === 'hi'))
    const path = await call('GET', '/resources?path=cybersecurity')
    assert.equal(path.body.total, expected((r) => r.topics.some((t) => t.startsWith('cybersecurity/'))))

    const combined = await call('GET', '/resources?path=frontend-development&type=documentation&price=free&level=beginner&pageSize=50')
    assert.equal(
      combined.body.total,
      expected(
        (r) =>
          r.topics.some((t) => t.startsWith('frontend-development/')) &&
          r.type === 'documentation' &&
          r.pricing === 'free' &&
          (r.difficulty === 'beginner' || r.difficulty === 'all-levels'),
      ),
    )
    for (const item of combined.body.items) {
      assert.equal(item.type, 'documentation')
      assert.equal(item.pricing, 'free')
      assert.ok(item.careers.includes('frontend-development'))
    }

    const tech = await call('GET', '/resources?tech=Python')
    assert.equal(tech.body.total, expected((r) => r.technologies.includes('Python')))
    assert.equal((await call('GET', '/resources?type=podcast')).status, 400)
  })

  test('details carry the original URL; unknown slugs are 404', async () => {
    const sample = resourceContent[0]
    const res = await call('GET', `/resources/${sample.slug}`)
    assert.equal(res.status, 200)
    assert.equal(res.body.resource.url, sample.url)
    assert.equal(res.body.resource.linkCheck, null, 'no check has run, so none is claimed')
    assert.equal((await call('GET', '/resources/not-a-resource')).status, 404)
  })

  test('topic and roadmap endpoints return the resources linked to each topic', async () => {
    const counts = new Map<string, number>()
    for (const r of resourceContent) for (const t of r.topics) counts.set(t, (counts.get(t) ?? 0) + 1)
    const [ref] = [...counts].find(([, n]) => n >= 2 && n <= 6)!
    const [career, topicKey] = ref.split('/')
    const expected = resourceContent.filter((r) => r.topics.includes(ref as never)).map((r) => r.slug).sort()

    const topic = await call('GET', `/resources/topic/${career}/${topicKey}`)
    assert.deepEqual(topic.body.resources.map((r: { slug: string }) => r.slug).sort(), expected)

    const roadmap = await call('GET', `/resources/roadmap/${career}`)
    assert.deepEqual(roadmap.body.topics[topicKey].map((r: { slug: string }) => r.slug).sort(), expected)
    assert.equal((await call('GET', '/resources/roadmap/not-a-career')).status, 404)
  })

  test('the roadmap endpoint lists course lessons that cover a topic', async () => {
    const lesson = lessons.find((l) => l.topics?.length)!
    const [career, topicKey] = lesson.topics![0].split('/')
    const res = await call('GET', `/resources/roadmap/${career}`)
    assert.ok(res.body.courses[topicKey].some((c: { slug: string; lessonKey: string }) => c.slug === course.slug && c.lessonKey === lesson.key))
  })
})

describe('bookmarks', () => {
  const [first, second] = resourceContent

  test('need a session', async () => {
    assert.equal((await call('GET', '/bookmarks')).status, 401)
    assert.equal((await call('PUT', `/bookmarks/${first.slug}`)).status, 401)
  })

  test('save, persist, stay unique and remove', async () => {
    assert.equal((await call('PUT', `/bookmarks/${first.slug}`, { cookie: ana })).status, 200)
    assert.equal((await call('PUT', `/bookmarks/${first.slug}`, { cookie: ana })).status, 200)
    assert.equal((await call('PUT', `/bookmarks/${second.slug}`, { cookie: ana })).status, 200)

    // A fresh request (as after a page refresh) reads them back from MongoDB.
    const list = await call('GET', '/bookmarks', { cookie: ana })
    assert.deepEqual(list.body.bookmarks.map((b: { resource: { slug: string } }) => b.resource.slug), [second.slug, first.slug])
    const slugs = await call('GET', '/bookmarks/slugs', { cookie: ana })
    assert.deepEqual(slugs.body.slugs.sort(), [first.slug, second.slug].sort())

    assert.equal((await call('DELETE', `/bookmarks/${second.slug}`, { cookie: ana })).status, 200)
    const after = await call('GET', '/bookmarks', { cookie: ana })
    assert.deepEqual(after.body.bookmarks.map((b: { resource: { slug: string } }) => b.resource.slug), [first.slug])
    assert.equal((await call('PUT', '/bookmarks/not-a-resource', { cookie: ana })).status, 404)
  })

  test('are private to each learner', async () => {
    const theirs = await call('GET', '/bookmarks', { cookie: ben })
    assert.deepEqual(theirs.body.bookmarks, [])
    // Removing a resource Ben never saved leaves Ana's bookmark alone.
    await call('DELETE', `/bookmarks/${first.slug}`, { cookie: ben })
    const mine = await call('GET', '/bookmarks/slugs', { cookie: ana })
    assert.deepEqual(mine.body.slugs, [first.slug])
  })

  test('the dashboard summarises saved resources', async () => {
    const res = await call('GET', '/dashboard?today=2026-12-20', { cookie: ana })
    assert.equal(res.status, 200)
    assert.equal(res.body.saved.count, 1)
    assert.equal(res.body.saved.recent[0].resource.slug, first.slug)
  })
})

describe('courses', () => {
  test('can be browsed and opened', async () => {
    const list = await call('GET', '/courses')
    assert.equal(list.status, 200)
    assert.equal(list.body.total, courseContent.length)
    const detail = await call('GET', `/courses/${course.slug}`)
    assert.equal(detail.status, 200)
    assert.equal(detail.body.course.modules.length, course.modules.length)
    assert.equal(detail.body.course.lessonCount, lessons.length)
    const filtered = await call('GET', '/courses?path=data-science')
    for (const item of filtered.body.items) assert.ok(item.careers.includes('data-science'))
    assert.equal((await call('GET', '/courses/not-a-course')).status, 404)
  })

  test('progress needs a session and enrollment', async () => {
    assert.equal((await call('PUT', `/courses/${course.slug}/enrollment`)).status, 401)
    const before = await call('GET', `/courses/${course.slug}/progress`, { cookie: ana })
    assert.deepEqual(before.body.progress, { enrolled: false })
    const notEnrolled = await call('PUT', `/courses/${course.slug}/lessons/${lessons[0].key}/completion`, { cookie: ana })
    assert.equal(notEnrolled.status, 409)
    assert.equal(notEnrolled.body.error.code, 'NOT_ENROLLED')
  })

  test('enroll, complete lessons, compute progress and resume', async () => {
    const enrolled = await call('PUT', `/courses/${course.slug}/enrollment`, { cookie: ana })
    assert.equal(enrolled.status, 200)
    assert.equal(enrolled.body.progress.completed, 0)
    assert.equal(enrolled.body.progress.status, 'not-started')
    assert.equal(enrolled.body.progress.resume.lessonKey, lessons[0].key)

    await call('PUT', `/courses/${course.slug}/lessons/${lessons[0].key}/completion`, { cookie: ana })
    await call('PUT', `/courses/${course.slug}/lessons/${lessons[0].key}/completion`, { cookie: ana })
    const res = await call('PUT', `/courses/${course.slug}/lessons/${lessons[2].key}/completion`, { cookie: ana })
    const progress = res.body.progress
    assert.equal(progress.completed, 2, 'completing the same lesson twice counts once')
    assert.equal(progress.total, lessons.length)
    assert.equal(progress.percent, Math.floor((2 / lessons.length) * 100))
    assert.equal(progress.status, 'in-progress')
    assert.equal(progress.resume.lessonKey, lessons[3].key, 'resumes after the last lesson touched')

    // Persisted: a fresh read gives the same answer.
    const again = await call('GET', `/courses/${course.slug}/progress`, { cookie: ana })
    assert.equal(again.body.progress.completed, 2)

    const undone = await call('DELETE', `/courses/${course.slug}/lessons/${lessons[2].key}/completion`, { cookie: ana })
    assert.equal(undone.body.progress.completed, 1)

    assert.equal((await call('PUT', `/courses/${course.slug}/lessons/not-a-lesson/completion`, { cookie: ana })).status, 404)
  })

  test('completing every lesson marks the course complete', async () => {
    for (const lesson of lessons) await call('PUT', `/courses/${course.slug}/lessons/${lesson.key}/completion`, { cookie: ana })
    const res = await call('GET', `/courses/${course.slug}/progress`, { cookie: ana })
    assert.equal(res.body.progress.percent, 100)
    assert.equal(res.body.progress.status, 'completed')
    assert.equal(res.body.progress.resume, null)
  })

  test('course lessons never complete roadmap topics', async () => {
    const res = await call('GET', '/progress', { cookie: ana })
    assert.equal(res.status, 200)
    const completed = res.body.progress.reduce((sum: number, p: { overall: { completed: number } }) => sum + p.overall.completed, 0)
    assert.equal(completed, 0)
  })

  test('enrollments are private to each learner', async () => {
    const theirs = await call('GET', '/enrollments', { cookie: ben })
    assert.deepEqual(theirs.body.enrollments, [])
    const theirProgress = await call('GET', `/courses/${course.slug}/progress`, { cookie: ben })
    assert.deepEqual(theirProgress.body.progress, { enrolled: false })
    const mine = await call('GET', '/enrollments', { cookie: ana })
    assert.equal(mine.body.enrollments.length, 1)
    assert.equal(mine.body.enrollments[0].course.slug, course.slug)
    const dashboard = await call('GET', '/dashboard?today=2026-12-20', { cookie: ana })
    assert.equal(dashboard.body.courses.count, 1)
  })

  test('unenrolling removes the learner’s progress', async () => {
    const res = await call('DELETE', `/courses/${course.slug}/enrollment`, { cookie: ana })
    assert.deepEqual(res.body.progress, { enrolled: false })
    assert.deepEqual((await call('GET', '/enrollments', { cookie: ana })).body.enrollments, [])
  })
})

describe('admin content API', () => {
  const topic = resourceContent[0].topics[0]
  const [topicCareer, topicKey] = topic.split('/')
  const draft = {
    slug: 'test-admin-resource',
    title: 'A resource added by an admin',
    description: 'Used by the test suite to check the admin content API end to end.',
    url: 'https://example.com/learn',
    provider: 'Example',
    type: 'article',
    category: 'web-development',
    difficulty: 'beginner',
    pricing: 'free',
    technologies: ['HTML'],
    topics: [{ career: topicCareer, topicKey }],
  }

  test('is closed to visitors and learners', async () => {
    assert.equal((await call('GET', '/admin/resources')).status, 401)
    for (const [method, path] of [
      ['GET', '/admin/resources'],
      ['POST', '/admin/resources'],
      ['PATCH', `/admin/resources/${resourceContent[0].slug}`],
      ['DELETE', `/admin/resources/${resourceContent[0].slug}`],
      ['POST', '/admin/resources/verify'],
      ['GET', '/admin/courses'],
      ['DELETE', `/admin/courses/${course.slug}`],
    ] as const) {
      const res = await call(method, path, { cookie: ana, body: method === 'GET' ? undefined : {} })
      assert.equal(res.status, 403, `${method} ${path}`)
    }
    assert.equal((await call('GET', `/resources/${resourceContent[0].slug}`)).status, 200, 'nothing was changed')
  })

  test('creates drafts, publishes and unpublishes', async () => {
    const created = await call('POST', '/admin/resources', { cookie: admin, body: draft })
    assert.equal(created.status, 201)
    assert.equal(created.body.resource.status, 'draft')
    assert.deepEqual(created.body.resource.careers, [topicCareer])
    assert.equal((await call('GET', `/resources/${draft.slug}`)).status, 404, 'drafts are not public')
    assert.equal((await call('POST', '/admin/resources', { cookie: admin, body: draft })).status, 409)

    await call('PUT', `/admin/resources/${draft.slug}/status`, { cookie: admin, body: { status: 'published' } })
    assert.equal((await call('GET', `/resources/${draft.slug}`)).status, 200)
    const forTopic = await call('GET', `/resources/topic/${topicCareer}/${topicKey}`)
    assert.ok(forTopic.body.resources.length > 0)

    await call('PUT', `/admin/resources/${draft.slug}/status`, { cookie: admin, body: { status: 'draft' } })
    assert.equal((await call('GET', `/resources/${draft.slug}`)).status, 404)
  })

  test('validates input, URLs and topic links', async () => {
    const badUrl = await call('POST', '/admin/resources', { cookie: admin, body: { ...draft, slug: 'bad-url', url: 'http://example.com' } })
    assert.equal(badUrl.status, 400)
    assert.ok(badUrl.body.error.fieldErrors.url)
    const badTopic = await call('POST', '/admin/resources', {
      cookie: admin,
      body: { ...draft, slug: 'bad-topic', topics: [{ career: topicCareer, topicKey: 'no-such-topic' }] },
    })
    assert.equal(badTopic.status, 400)
    const extra = await call('POST', '/admin/resources', { cookie: admin, body: { ...draft, slug: 'extra', rating: 5 } })
    assert.equal(extra.status, 400)
  })

  test('edits hand seeded records to the admin, and the seed leaves them alone', async () => {
    const seeded = resourceContent[1]
    const res = await call('PATCH', `/admin/resources/${seeded.slug}`, { cookie: admin, body: { title: 'Edited by an admin' } })
    assert.equal(res.status, 200)
    assert.equal(res.body.resource.managedBy, 'admin')
    assert.equal(res.body.resource.status, 'published', 'an edit leaves the other fields alone')
    assert.equal(res.body.resource.topics.length, seeded.topics.length)
    const report = await syncResources()
    assert.equal(report.adminOwned, 1)
    assert.equal((await call('GET', `/resources/${seeded.slug}`)).body.resource.title, 'Edited by an admin')
  })

  test('a changed URL clears the old link check', async () => {
    await ResourceModel.updateOne(
      { slug: draft.slug },
      { $set: { verification: { status: 'ok', httpStatus: 200, finalUrl: draft.url, note: null, checkedAt: new Date() } } },
    )
    const res = await call('PATCH', `/admin/resources/${draft.slug}`, { cookie: admin, body: { url: 'https://example.org/other' } })
    assert.equal(res.body.resource.verification.status, 'unchecked')
    assert.equal(res.body.resource.verification.checkedAt, null)
  })

  test('the link check refuses private and non-https addresses without fetching them', async () => {
    for (const url of ['https://10.0.0.1/x', 'https://127.0.0.1/x', 'https://localhost/x', 'http://example.com/']) {
      const result = await checkLink(url)
      assert.equal(result.status, 'error', url)
      assert.equal(result.httpStatus, null)
    }
    await call('PATCH', `/admin/resources/${draft.slug}`, { cookie: admin, body: { url: 'https://10.1.2.3/private' } })
    const res = await call('POST', `/admin/resources/${draft.slug}/verify`, { cookie: admin })
    assert.equal(res.status, 200)
    assert.equal(res.body.verification.status, 'error')
    assert.ok(res.body.verification.checkedAt)
  })

  test('deleting: admin-made resources go with their bookmarks; seeded ones are archived', async () => {
    await call('PUT', `/admin/resources/${draft.slug}/status`, { cookie: admin, body: { status: 'published' } })
    await call('PUT', `/bookmarks/${draft.slug}`, { cookie: ben })
    const removed = await call('DELETE', `/admin/resources/${draft.slug}`, { cookie: admin })
    assert.deepEqual(removed.body, { deleted: true, archived: false })
    assert.deepEqual((await call('GET', '/bookmarks/slugs', { cookie: ben })).body.slugs, [])

    const seeded = resourceContent[2]
    const archived = await call('DELETE', `/admin/resources/${seeded.slug}`, { cookie: admin })
    assert.deepEqual(archived.body, { deleted: false, archived: true })
    assert.equal((await call('GET', `/resources/${seeded.slug}`)).status, 404)
    await syncResources()
    assert.equal((await call('GET', `/resources/${seeded.slug}`)).status, 404, 'the seed does not bring it back')
  })

  test('manages courses, modules and lessons', async () => {
    const body = {
      slug: 'test-admin-course',
      title: 'An admin-made course',
      description: 'Used by the test suite to check course management end to end.',
      provider: 'Example',
      arrangedBy: 'cairn',
      url: 'https://example.com/course',
      objectives: ['Check the admin API'],
      careers: [topicCareer],
      technologies: ['HTML'],
      difficulty: 'beginner',
      pricing: 'free',
      status: 'published',
      modules: [{ key: 'one', title: 'Module one', lessons: [{ key: 'a', title: 'Lesson A', url: 'https://example.com/a' }] }],
    }
    assert.equal((await call('POST', '/admin/courses', { cookie: admin, body })).status, 201)
    const added = await call('POST', `/admin/courses/${body.slug}/modules/one/lessons`, {
      cookie: admin,
      body: { key: 'b', title: 'Lesson B', url: 'https://example.com/b', topics: [{ career: topicCareer, topicKey }] },
    })
    assert.equal(added.status, 201)
    assert.equal(added.body.course.lessonCount, 2)
    const dup = await call('POST', `/admin/courses/${body.slug}/modules`, {
      cookie: admin,
      body: { key: 'two', title: 'Module two', lessons: [{ key: 'a', title: 'Again', url: 'https://example.com/a' }] },
    })
    assert.equal(dup.status, 400, 'lesson keys stay unique across the course')

    await call('PUT', `/courses/${body.slug}/enrollment`, { cookie: ben })
    await call('PUT', `/courses/${body.slug}/lessons/a/completion`, { cookie: ben })
    const renamed = await call('PATCH', `/admin/courses/${body.slug}/lessons/a`, { cookie: admin, body: { title: 'Lesson A, renamed' } })
    assert.equal(renamed.status, 200)
    assert.equal(renamed.body.course.status, 'published')
    const progress = await call('GET', `/courses/${body.slug}/progress`, { cookie: ben })
    assert.equal(progress.body.progress.completed, 1, 'editing a lesson keeps learner progress')
    assert.equal(progress.body.progress.percent, 50)

    await call('DELETE', `/admin/courses/${body.slug}/lessons/a`, { cookie: admin })
    const after = await call('GET', `/courses/${body.slug}/progress`, { cookie: ben })
    assert.equal(after.body.progress.total, 1)
    assert.equal(after.body.progress.completed, 0)

    const deleted = await call('DELETE', `/admin/courses/${body.slug}`, { cookie: admin })
    assert.deepEqual(deleted.body, { deleted: true, archived: false })
    assert.deepEqual((await call('GET', '/enrollments', { cookie: ben })).body.enrollments, [])
  })
})
