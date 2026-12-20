/**
 * Projects, progress, submissions, screenshots and portfolios, against a real
 * MongoDB (its own database).
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_PROJECTS_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_projects'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { careerContent } = await import('../src/content/index.js')
const { resourceContent } = await import('../src/content/learning/index.js')
const { projectContent } = await import('../src/content/projects/index.js')
const { validateProjects } = await import('../src/content/projects/validateProjects.js')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncProjects } = await import('../src/modules/projects/project.sync.js')
const { ProjectModel } = await import('../src/modules/projects/project.model.js')
const { default: bcrypt } = await import('bcrypt')
const { UserModel } = await import('../src/modules/users/user.model.js')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>

async function call(method: string, path: string, options: { body?: unknown; cookie?: string | null } = {}) {
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) })
  const type = res.headers.get('content-type') ?? ''
  const body = type.includes('json') ? await res.json() : await res.arrayBuffer()
  return { status: res.status, body, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null, headers: res.headers }
}

// A 1×1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

async function upload(cookie: string | null, bytes: Buffer = PNG) {
  const form = new FormData()
  form.append('image', new Blob([bytes], { type: 'image/png' }), 'shot.png')
  const res = await fetch(`${baseUrl}/project-images`, { method: 'POST', headers: { origin: 'http://localhost:5173', cookie: cookie ?? '' }, body: form })
  return { status: res.status, body: await res.json() }
}

const PASSWORD = 'trail-head-42'
let passwordHash = ''
async function signIn(email: string, careerPath?: string) {
  passwordHash ||= await bcrypt.hash(PASSWORD, 4)
  await UserModel.create({ email, passwordHash, role: 'learner', profile: { fullName: 'Test Learner', bio: 'Builds things.', githubUrl: 'https://github.com/test', ...(careerPath ? { careerPath } : {}) } })
  const res = await call('POST', '/auth/login', { body: { email, password: PASSWORD } })
  assert.equal(res.status, 200)
  return res.cookie
}

const landing = projectContent.find((p) => p.slug === 'responsive-product-landing-page')!
const taskKeys = landing.milestones.flatMap((m) => m.tasks.map((t) => t.key))
const today = new Date().toISOString().slice(0, 10)
let ana: string | null = null
let ben: string | null = null
let submissionId = ''
let imageId = ''

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  await syncResources()
  const report = await syncProjects()
  assert.equal(report.created, projectContent.length)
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

describe('project content', () => {
  test('is valid and covers all 13 career paths', () => {
    assert.deepEqual(validateProjects(careerContent, resourceContent, projectContent), [])
    assert.equal(new Set(projectContent.map((p) => p.career)).size, 13)
  })
  test('a second sync changes nothing', async () => {
    const report = await syncProjects()
    assert.equal(report.unchanged, projectContent.length)
  })
})

describe('discovery', () => {
  test('lists published projects publicly, with filters and search', async () => {
    const all = await call('GET', '/projects?pageSize=50')
    assert.equal(all.status, 200)
    assert.equal(all.body.total, projectContent.length)
    assert.deepEqual(all.body.mine, {})
    const path = await call('GET', '/projects?path=data-science')
    assert.ok(path.body.items.length > 0 && path.body.items.every((p: { career: string }) => p.career === 'data-science'))
    const level = await call('GET', '/projects?level=advanced')
    assert.ok(level.body.items.every((p: { difficulty: string }) => p.difficulty === 'advanced'))
    const tech = await call('GET', '/projects?tech=terraform')
    assert.ok(tech.body.items.length > 0 && tech.body.items.every((p: { technologies: string[] }) => p.technologies.some((t) => /terraform/i.test(t))))
    const search = await call('GET', '/projects?q=budget')
    assert.deepEqual(search.body.items.map((p: { slug: string }) => p.slug), ['budget-tracker-vanilla-js'])
    assert.equal((await call('GET', '/projects?level=expert')).status, 400)
  })

  test('detail has requirements, milestones, resources and roadmap links', async () => {
    const res = await call('GET', `/projects/${landing.slug}`)
    assert.equal(res.status, 200)
    const p = res.body.project
    assert.equal(p.milestones.length, landing.milestones.length)
    assert.equal(p.taskCount, taskKeys.length)
    assert.ok(p.acceptanceCriteria.length >= 3 && p.features.length >= 3)
    assert.ok(p.resources.length > 0 && p.resources.every((r: { url: string }) => r.url.startsWith('https://')))
    assert.ok(p.topics.every((t: { title: string }) => t.title.length > 0))
    assert.equal(res.body.mine, null)
    assert.equal((await call('GET', '/projects/no-such-project')).status, 404)
  })

  test('roadmap shows projects per stage and topic', async () => {
    const res = await call('GET', '/projects/roadmap/frontend-development')
    assert.ok(res.body.stages['frontend-projects'].some((p: { slug: string }) => p.slug === landing.slug))
    assert.ok(res.body.topics['project-landing-page'].some((p: { slug: string }) => p.slug === landing.slug))
    assert.equal((await call('GET', '/projects/roadmap/nope')).status, 404)
  })
})

describe('workspace and progress', () => {
  test('private operations require sign-in', async () => {
    assert.equal((await call('POST', `/projects/${landing.slug}/workspace`, { body: {} })).status, 401)
    assert.equal((await call('GET', '/my-projects')).status, 401)
    assert.equal((await call('GET', '/portfolio')).status, 401)
  })

  test('a project can be saved, then started', async () => {
    const saved = await call('POST', `/projects/${landing.slug}/workspace`, { cookie: ana, body: { start: false } })
    assert.equal(saved.status, 201)
    assert.equal(saved.body.mine.status, 'not-started')
    assert.equal(saved.body.mine.percent, 0)
    const started = await call('POST', `/projects/${landing.slug}/workspace`, { cookie: ana, body: { start: true } })
    assert.equal(started.status, 200)
    assert.equal(started.body.mine.status, 'in-progress')
    assert.ok(started.body.mine.startedAt)
  })

  test('task completion persists and progress is calculated from tasks', async () => {
    const [first, second] = taskKeys
    let res = await call('PUT', `/my-projects/${landing.slug}/tasks/${first}`, { cookie: ana })
    res = await call('PUT', `/my-projects/${landing.slug}/tasks/${second}`, { cookie: ana })
    res = await call('PUT', `/my-projects/${landing.slug}/tasks/${second}`, { cookie: ana }) // idempotent
    assert.equal(res.body.mine.completed, 2)
    assert.equal(res.body.mine.percent, Math.round((2 / taskKeys.length) * 100))
    const m0 = landing.milestones[0]!
    assert.deepEqual(res.body.mine.milestones[0], { key: m0.key, completed: 2, total: m0.tasks.length })
    res = await call('DELETE', `/my-projects/${landing.slug}/tasks/${second}`, { cookie: ana })
    assert.equal(res.body.mine.completed, 1)
    const detail = await call('GET', `/projects/${landing.slug}`, { cookie: ana })
    assert.deepEqual(detail.body.mine.completedTasks, [first])
    assert.equal((await call('PUT', `/my-projects/${landing.slug}/tasks/not-a-task`, { cookie: ana })).status, 404)
  })

  test('status changes follow the rules', async () => {
    let res = await call('PATCH', `/my-projects/${landing.slug}/status`, { cookie: ana, body: { status: 'paused' } })
    assert.equal(res.body.mine.status, 'paused')
    res = await call('PATCH', `/my-projects/${landing.slug}/status`, { cookie: ana, body: { status: 'completed' } })
    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, 'TASKS_INCOMPLETE')
    // Working on a task resumes a paused project.
    res = await call('PUT', `/my-projects/${landing.slug}/tasks/${taskKeys[1]}`, { cookie: ana })
    assert.equal(res.body.mine.status, 'in-progress')
    for (const key of taskKeys) res = await call('PUT', `/my-projects/${landing.slug}/tasks/${key}`, { cookie: ana })
    assert.equal(res.body.mine.percent, 100)
    res = await call('PATCH', `/my-projects/${landing.slug}/status`, { cookie: ana, body: { status: 'completed' } })
    assert.equal(res.body.mine.status, 'completed')
    assert.ok(res.body.mine.completedAt)
    res = await call('PUT', `/my-projects/${landing.slug}/tasks/${taskKeys[0]}`, { cookie: ana })
    assert.equal(res.status, 409)
    assert.equal((await call('PATCH', `/my-projects/${landing.slug}/status`, { cookie: ana, body: { status: 'not-started' } })).status, 409)
  })

  test('abandon and resume, and removal only of untouched projects', async () => {
    const slug = 'budget-tracker-vanilla-js'
    await call('POST', `/projects/${slug}/workspace`, { cookie: ana, body: { start: true } })
    let res = await call('PATCH', `/my-projects/${slug}/status`, { cookie: ana, body: { status: 'abandoned' } })
    assert.equal(res.body.mine.status, 'abandoned')
    res = await call('PATCH', `/my-projects/${slug}/status`, { cookie: ana, body: { status: 'in-progress' } })
    assert.equal(res.body.mine.status, 'in-progress')
    assert.equal((await call('DELETE', `/my-projects/${slug}`, { cookie: ana })).status, 409)
    await call('POST', '/projects/react-movie-explorer/workspace', { cookie: ana, body: { start: false } })
    assert.equal((await call('DELETE', '/my-projects/react-movie-explorer', { cookie: ana })).status, 204)
    const mine = await call('GET', '/my-projects', { cookie: ana })
    assert.deepEqual(mine.body.projects.map((p: { project: { slug: string } }) => p.project.slug).sort(), [slug, landing.slug].sort())
  })

  test('progress survives project edits: removed tasks stop counting but are kept', async () => {
    await ProjectModel.updateOne({ slug: landing.slug }, { $pop: { 'milestones.0.tasks': 1 }, $inc: { taskCount: -1 } })
    const res = await call('GET', `/projects/${landing.slug}`, { cookie: ana })
    assert.equal(res.body.mine.total, taskKeys.length - 1)
    assert.equal(res.body.mine.completed, taskKeys.length - 1)
    await ProjectModel.updateOne({ slug: landing.slug }, { $set: { contentHash: null, status: 'archived' } })
    // Archived: hidden from the library, still readable by learners who have it.
    assert.equal((await call('GET', `/projects/${landing.slug}`)).status, 404)
    assert.equal((await call('GET', `/projects/${landing.slug}`, { cookie: ana })).status, 200)
    await syncProjects()
    const restored = await call('GET', `/projects/${landing.slug}`, { cookie: ana })
    assert.equal(restored.body.mine.completed, taskKeys.length)
  })
})

describe('submissions and screenshots', () => {
  test('uploads only accept real images', async () => {
    assert.equal((await upload(ana, Buffer.from('not an image at all, honestly'))).status, 400)
    const res = await upload(ana)
    assert.equal(res.status, 201)
    imageId = res.body.image.id
    const own = await call('GET', `/project-images/${imageId}`, { cookie: ana })
    assert.equal(own.status, 200)
    assert.equal(own.headers.get('content-type'), 'image/png')
    // Not yet on a public portfolio: nobody else can see it.
    assert.equal((await call('GET', `/project-images/${imageId}`, { cookie: ben })).status, 404)
    assert.equal((await call('GET', `/project-images/${imageId}`)).status, 404)
  })

  test('submissions validate links and can be updated', async () => {
    const body = {
      repoUrl: 'https://github.com/ana/landing-page',
      liveUrl: 'https://ana.github.io/landing-page/',
      description: 'A responsive landing page for a fictional note-taking app, built mobile first.',
      technologies: ['HTML', 'CSS'],
      images: [imageId],
      learned: 'Grid for two-dimensional layouts and testing at 320px first.',
      challenges: 'Making the pricing table readable on phones.',
    }
    for (const bad of [
      { repoUrl: 'https://example.com/ana/landing' },
      { repoUrl: 'http://github.com/ana/landing' },
      { repoUrl: 'https://github.com/ana' },
      { liveUrl: 'javascript:alert(1)' },
      { liveUrl: 'https://localhost:3000' },
      { liveUrl: 'https://192.168.1.10/app' },
    ]) {
      const res = await call('PUT', `/my-projects/${landing.slug}/submission`, { cookie: ana, body: { ...body, ...bad } })
      assert.equal(res.status, 400, JSON.stringify(bad))
    }
    assert.equal((await call('PUT', `/my-projects/${landing.slug}/submission`, { cookie: ana, body: { ...body, repoUrl: '', liveUrl: '' } })).status, 400)
    assert.equal((await call('PUT', `/my-projects/${landing.slug}/submission`, { cookie: ana, body: { ...body, verified: true } })).status, 400)
    let res = await call('PUT', `/my-projects/${landing.slug}/submission`, { cookie: ana, body })
    assert.equal(res.status, 201)
    submissionId = res.body.submission.id
    assert.equal(res.body.submission.images[0].url, `/api/project-images/${imageId}`)
    assert.ok(!('verified' in res.body.submission))
    res = await call('PUT', `/my-projects/${landing.slug}/submission`, { cookie: ana, body: { ...body, challenges: 'Updated challenges.' } })
    assert.equal(res.status, 200)
    assert.equal(res.body.submission.id, submissionId)
    assert.equal(res.body.submission.challenges, 'Updated challenges.')
    const list = await call('GET', '/submissions', { cookie: ana })
    assert.equal(list.body.submissions.length, 1)
  })

  test('another user’s images cannot be attached', async () => {
    await call('POST', '/projects/library-rest-api/workspace', { cookie: ben, body: { start: true } })
    const res = await call('PUT', '/my-projects/library-rest-api/submission', {
      cookie: ben,
      body: { repoUrl: 'https://github.com/ben/library', description: 'A library API with loans, members and books.', learned: 'Status codes and constraints.', images: [imageId] },
    })
    assert.equal(res.status, 400)
  })
})

describe('portfolio', () => {
  let externalId = ''
  let cairnId = ''

  test('entries can be added and edited, and start private', async () => {
    let res = await call('POST', '/portfolio/entries', { cookie: ana, body: { kind: 'cairn', submission: submissionId } })
    assert.equal(res.status, 201)
    cairnId = res.body.entry.id
    assert.equal(res.body.entry.visibility, 'private')
    assert.equal(res.body.entry.title, landing.title)
    assert.equal((await call('POST', '/portfolio/entries', { cookie: ana, body: { kind: 'cairn', submission: submissionId } })).status, 409)
    res = await call('POST', '/portfolio/entries', {
      cookie: ana,
      body: { kind: 'external', title: 'Weather widget', description: 'A small widget that shows a five-day forecast for any city.', liveUrl: 'https://weather.example.dev' },
    })
    assert.equal(res.status, 201)
    externalId = res.body.entry.id
    res = await call('PATCH', `/portfolio/entries/${externalId}`, { cookie: ana, body: { title: 'Forecast widget', technologies: ['JavaScript'] } })
    assert.equal(res.body.entry.title, 'Forecast widget')
    assert.equal((await call('PATCH', `/portfolio/entries/${cairnId}`, { cookie: ana, body: { title: 'Nope' } })).status, 409)
    assert.equal((await call('PATCH', `/portfolio/entries/${externalId}`, { cookie: ben, body: { featured: true } })).status, 404)
    assert.equal((await call('POST', '/portfolio/entries', { cookie: ben, body: { kind: 'cairn', submission: submissionId } })).status, 404)
  })

  test('public page needs a handle and public visibility, and shows only public entries', async () => {
    assert.equal((await call('PATCH', '/portfolio/settings', { cookie: ana, body: { visibility: 'public' } })).status, 400)
    assert.equal((await call('PATCH', '/portfolio/settings', { cookie: ana, body: { handle: 'admin' } })).status, 409)
    let res = await call('PATCH', '/portfolio/settings', { cookie: ana, body: { handle: 'Ana-Builds', headline: 'Frontend developer' } })
    assert.equal(res.body.settings.handle, 'ana-builds')
    assert.equal((await call('PATCH', '/portfolio/settings', { cookie: ben, body: { handle: 'ana-builds' } })).status, 409)
    // Still private.
    assert.equal((await call('GET', '/portfolios/ana-builds')).status, 404)
    await call('PATCH', '/portfolio/settings', { cookie: ana, body: { visibility: 'public' } })
    res = await call('GET', '/portfolios/ana-builds')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.portfolio.projects, [])
    assert.ok(!JSON.stringify(res.body).includes('ana@example.com'))
    await call('PATCH', `/portfolio/entries/${cairnId}`, { cookie: ana, body: { visibility: 'public' } })
    res = await call('GET', '/portfolios/ana-builds')
    assert.deepEqual(res.body.portfolio.projects.map((p: { title: string }) => p.title), [landing.title])
    assert.equal(res.body.portfolio.links.github, 'https://github.com/test')
    assert.ok(!('visibility' in res.body.portfolio.projects[0]))
    // The screenshot is now public; the external entry's stays hidden while private.
    assert.equal((await call('GET', `/project-images/${imageId}`)).status, 200)
    await call('PATCH', '/portfolio/settings', { cookie: ana, body: { showLinks: false } })
    res = await call('GET', '/portfolios/ana-builds')
    assert.equal(res.body.portfolio.links.github, null)
  })

  test('featured entries and ordering', async () => {
    await call('PATCH', `/portfolio/entries/${externalId}`, { cookie: ana, body: { visibility: 'public' } })
    let res = await call('PUT', '/portfolio/order', { cookie: ana, body: { ids: [externalId, cairnId] } })
    assert.deepEqual(res.body.entries.map((e: { id: string }) => e.id), [externalId, cairnId])
    let pub = await call('GET', '/portfolios/ana-builds')
    assert.deepEqual(pub.body.portfolio.projects.map((p: { id: string }) => p.id), [externalId, cairnId])
    await call('PATCH', `/portfolio/entries/${cairnId}`, { cookie: ana, body: { featured: true } })
    pub = await call('GET', '/portfolios/ana-builds')
    assert.deepEqual(pub.body.portfolio.projects.map((p: { id: string }) => p.id), [cairnId, externalId])
    assert.equal((await call('PUT', '/portfolio/order', { cookie: ana, body: { ids: [externalId] } })).status, 400)
    res = await call('PUT', '/portfolio/order', { cookie: ben, body: { ids: [externalId, cairnId] } })
    assert.equal(res.status, 400)
  })

  test('private entries and portfolios stay private', async () => {
    await call('PATCH', `/portfolio/entries/${externalId}`, { cookie: ana, body: { visibility: 'private' } })
    let pub = await call('GET', '/portfolios/ana-builds')
    assert.deepEqual(pub.body.portfolio.projects.map((p: { id: string }) => p.id), [cairnId])
    await call('PATCH', '/portfolio/settings', { cookie: ana, body: { visibility: 'private' } })
    assert.equal((await call('GET', '/portfolios/ana-builds')).status, 404)
    assert.equal((await call('GET', `/project-images/${imageId}`)).status, 404)
    const mine = await call('GET', '/portfolio', { cookie: ana })
    assert.equal(mine.body.entries.length, 2)
    const bens = await call('GET', '/portfolio', { cookie: ben })
    assert.equal(bens.body.entries.length, 0)
    assert.equal((await call('DELETE', `/portfolio/entries/${externalId}`, { cookie: ben })).status, 404)
    assert.equal((await call('DELETE', `/portfolio/entries/${externalId}`, { cookie: ana })).status, 204)
  })

  test('other users cannot touch someone’s projects', async () => {
    assert.equal((await call('PUT', `/my-projects/${landing.slug}/tasks/${taskKeys[0]}`, { cookie: ben })).status, 404)
    assert.equal((await call('PATCH', `/my-projects/${landing.slug}/status`, { cookie: ben, body: { status: 'paused' } })).status, 404)
    const sub = await call('GET', `/my-projects/${landing.slug}/submission`, { cookie: ben })
    assert.equal(sub.status, 404)
    const bensList = await call('GET', '/my-projects', { cookie: ben })
    assert.deepEqual(bensList.body.projects.map((p: { project: { slug: string } }) => p.project.slug), ['library-rest-api'])
  })
})

describe('dashboard', () => {
  test('shows real counts and career recommendations', async () => {
    const res = await call('GET', `/dashboard?today=${today}`, { cookie: ana })
    assert.equal(res.status, 200)
    const p = res.body.projects
    assert.deepEqual(p.counts, { total: 2, active: 1, completed: 1, saved: 0 })
    assert.equal(p.active[0].project.slug, 'budget-tracker-vanilla-js')
    assert.ok(p.recommended.length > 0 && p.recommended.every((r: { career: string; slug: string }) => r.career === 'frontend-development' && r.slug === 'react-movie-explorer'))
    const fresh = await call('GET', `/dashboard?today=${today}`, { cookie: await signIn('cara@example.com') })
    assert.deepEqual(fresh.body.projects.counts, { total: 0, active: 0, completed: 0, saved: 0 })
    assert.deepEqual(fresh.body.projects.active, [])
  })
})
