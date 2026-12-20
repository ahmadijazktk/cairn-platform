/**
 * Phase 11 against a real MongoDB: roles and permissions, user management
 * safeguards, the append-only audit log, statistics, platform settings,
 * career/roadmap, quiz and project management, moderation by moderators, and
 * account deletion.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_ADMIN_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_admin'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
delete process.env.AI_PROVIDER

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncQuizzes } = await import('../src/modules/quizzes/quiz.sync.js')
const { syncProjects } = await import('../src/modules/projects/project.sync.js')
const { syncCourses } = await import('../src/modules/courses/course.sync.js')
const { UserModel } = await import('../src/modules/users/user.model.js')
const { AuditLogModel } = await import('../src/modules/audit/auditLog.model.js')
const { sanitizeMetadata } = await import('../src/modules/audit/audit.service.js')
const { CommunityCommentModel, CommunityPostModel, CommunityReactionModel } = await import('../src/modules/community/community.models.js')
const { CareerProgressModel } = await import('../src/modules/careers/careerProgress.model.js')
const { default: bcrypt } = await import('bcrypt')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>
const PASSWORD = 'trail-head-42'
const ORIGIN = 'http://localhost:5173'

async function call(method: string, path: string, cookie: string | null, body?: unknown) {
  const headers: Record<string, string> = { origin: ORIGIN }
  if (cookie) headers.cookie = cookie
  if (body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null, raw: text }
}

async function login(email: string) {
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })
  await res.text()
  return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? '' }
}

async function account(email: string, fullName: string, role: 'learner' | 'moderator' | 'admin' = 'learner') {
  const user = await UserModel.create({ email, passwordHash: await bcrypt.hash(PASSWORD, 4), role, profile: { fullName, careerPath: 'frontend-development' } })
  const { status, cookie } = await login(email)
  assert.equal(status, 200)
  return { id: String(user._id), cookie }
}

type Acct = Awaited<ReturnType<typeof account>>
let admin: Acct, mod: Acct, lea: Acct, sam: Acct

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  await syncResources()
  await syncCourses()
  await syncQuizzes()
  await syncProjects()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  admin = await account('root@example.com', 'Ada Admin', 'admin')
  mod = await account('mod@example.com', 'Mo Derator', 'moderator')
  lea = await account('lea@example.com', 'Lea Learner')
  sam = await account('sam@example.com', 'Sam Second')
})

after(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('roles and permissions', () => {
  test('the session reports the permissions of each role', async () => {
    const me = await call('GET', '/auth/me', mod.cookie)
    assert.equal(me.body.user.role, 'moderator')
    assert.ok(me.body.user.permissions.includes('moderation.manage'))
    assert.ok(!me.body.user.permissions.includes('stats.view'))
    const learner = await call('GET', '/auth/me', lea.cookie)
    assert.deepEqual(learner.body.user.permissions, [])
  })

  test('learners reach no staff endpoint', async () => {
    for (const path of ['/admin/stats', '/admin/users', '/admin/audit', '/admin/settings', '/admin/careers', '/admin/quizzes', '/admin/projects', '/admin/resources', '/admin/ai/usage', '/admin/community/reports'])
      assert.equal((await call('GET', path, lea.cookie)).status, 403, path)
    assert.equal((await call('GET', '/admin/stats', null)).status, 401)
  })

  test('moderators reach moderation and the user list, nothing else', async () => {
    assert.equal((await call('GET', '/admin/community/reports', mod.cookie)).status, 200)
    assert.equal((await call('GET', '/admin/users', mod.cookie)).status, 200)
    for (const path of ['/admin/stats', '/admin/audit', '/admin/settings', '/admin/careers', '/admin/quizzes', '/admin/projects', '/admin/resources', '/admin/courses', '/admin/ai/usage'])
      assert.equal((await call('GET', path, mod.cookie)).status, 403, path)
    assert.equal((await call('PUT', `/admin/users/${lea.id}/role`, mod.cookie, { role: 'admin' })).status, 403)
  })

  test('admins reach every staff endpoint', async () => {
    for (const path of ['/admin/stats', '/admin/users', '/admin/audit', '/admin/settings', '/admin/careers', '/admin/quizzes', '/admin/projects', '/admin/resources', '/admin/courses', '/admin/ai/usage', '/admin/community/reports'])
      assert.equal((await call('GET', path, admin.cookie)).status, 200, path)
  })

  test('nobody can give themselves a role through the profile API', async () => {
    const r = await call('PATCH', '/profile/me', lea.cookie, { role: 'admin' })
    assert.equal(r.status, 400)
    assert.equal((await UserModel.findById(lea.id))!.role, 'learner')
  })
})

describe('user management', () => {
  test('the list never contains password hashes; moderators do not see emails', async () => {
    const asAdmin = await call('GET', '/admin/users?q=lea', admin.cookie)
    assert.equal(asAdmin.body.total, 1)
    assert.equal(asAdmin.body.items[0].email, 'lea@example.com')
    assert.ok(!asAdmin.raw.includes('passwordHash') && !asAdmin.raw.includes('$2b$'))
    const asMod = await call('GET', '/admin/users', mod.cookie)
    assert.ok(asMod.body.items.every((u: { email: string | null }) => u.email === null))
    // Moderators cannot find people by email address.
    assert.equal((await call('GET', '/admin/users?q=lea%40example', mod.cookie)).body.total, 0)
    const filtered = await call('GET', '/admin/users?role=moderator', admin.cookie)
    assert.deepEqual(filtered.body.items.map((u: { id: string }) => u.id), [mod.id])
  })

  test('the detail view summarises activity without secrets', async () => {
    const r = await call('GET', `/admin/users/${lea.id}`, admin.cookie)
    assert.equal(r.status, 200)
    assert.equal(r.body.user.name, 'Lea Learner')
    assert.equal(typeof r.body.activity.topicsCompleted, 'number')
    assert.ok(r.body.activity.activeSessions >= 1)
    assert.ok(!r.raw.includes('passwordHash') && !r.raw.includes('$2b$'))
    assert.equal((await call('GET', '/admin/users/not-an-id', admin.cookie)).status, 404)
  })

  test('admins change roles, never their own, and the last admin stays', async () => {
    assert.equal((await call('PUT', `/admin/users/${admin.id}/role`, admin.cookie, { role: 'learner' })).status, 403)
    const promoted = await call('PUT', `/admin/users/${sam.id}/role`, admin.cookie, { role: 'admin' })
    assert.equal(promoted.status, 200)
    assert.equal(promoted.body.user.role, 'admin')
    // Sam, now an admin, may demote Ada because another admin remains.
    const demoted = await call('PUT', `/admin/users/${admin.id}/role`, sam.cookie, { role: 'moderator' })
    assert.equal(demoted.status, 200)
    // Ada has lost admin access on her very next request.
    assert.equal((await call('GET', '/admin/stats', admin.cookie)).status, 403)
    // Sam is now the only admin and cannot be demoted by anyone.
    assert.equal((await call('PUT', `/admin/users/${sam.id}/role`, sam.cookie, { role: 'learner' })).status, 403)
    // Restore Ada.
    assert.equal((await call('PUT', `/admin/users/${admin.id}/role`, sam.cookie, { role: 'admin' })).status, 200)
    const entries = await AuditLogModel.find({ action: 'user.role.changed', targetId: sam.id }).lean()
    assert.equal(entries.length, 1)
    assert.deepEqual({ from: entries[0]!.metadata.from, to: entries[0]!.metadata.to }, { from: 'learner', to: 'admin' })
  })

  test('suspension needs a reason, signs the person out and blocks sign-in', async () => {
    assert.equal((await call('PUT', `/admin/users/${lea.id}/status`, mod.cookie, { status: 'suspended' })).status, 400)
    const r = await call('PUT', `/admin/users/${lea.id}/status`, mod.cookie, { status: 'suspended', reason: 'Repeated spam in the community.' })
    assert.equal(r.status, 200)
    assert.equal(r.body.user.status, 'suspended')
    assert.equal(r.body.user.suspension.by, 'Mo Derator')
    assert.equal((await call('GET', '/auth/me', lea.cookie)).status, 401)
    assert.equal((await login('lea@example.com')).status, 403)
    const back = await call('PUT', `/admin/users/${lea.id}/status`, mod.cookie, { status: 'active' })
    assert.equal(back.body.user.suspension, null)
    const again = await login('lea@example.com')
    assert.equal(again.status, 200)
    lea.cookie = again.cookie
    const audit = await AuditLogModel.find({ targetId: lea.id, action: { $in: ['user.suspended', 'user.reactivated'] } }).lean()
    assert.equal(audit.length, 2)
  })

  test('moderators cannot act on staff, and nobody on themselves', async () => {
    assert.equal((await call('PUT', `/admin/users/${admin.id}/status`, mod.cookie, { status: 'suspended', reason: 'Testing limits here' })).status, 403)
    assert.equal((await call('PUT', `/admin/users/${mod.id}/status`, mod.cookie, { status: 'suspended', reason: 'Testing limits here' })).status, 403)
    assert.equal((await call('PUT', `/admin/users/${admin.id}/status`, admin.cookie, { status: 'suspended', reason: 'Testing limits here' })).status, 403)
  })
})

describe('audit log', () => {
  test('entries cannot be changed or deleted', async () => {
    assert.ok((await AuditLogModel.countDocuments()) > 0)
    await assert.rejects(AuditLogModel.updateMany({}, { $set: { action: 'x' } }), /cannot be changed/)
    await assert.rejects(AuditLogModel.deleteMany({}), /cannot be changed/)
    const entry = await AuditLogModel.findOne()
    entry!.set('action', 'tampered')
    await assert.rejects(entry!.save(), /cannot be changed/)
    assert.equal((await call('DELETE', `/admin/audit/${entry!.id}`, admin.cookie)).status, 404)
  })

  test('metadata never keeps secrets or email addresses', () => {
    const clean = sanitizeMetadata({ password: 'p', newPassword: 'p', token: 't', apiKey: 'k', email: 'a@b.c', passwordHash: 'h', nested: { secret: 's', ok: 1 }, $where: 'x', reason: 'fine' })
    assert.deepEqual(clean, { nested: { ok: 1 }, reason: 'fine' })
  })

  test('admins can read and filter it, with actor names resolved', async () => {
    const r = await call('GET', '/admin/audit?action=user.suspended', admin.cookie)
    assert.equal(r.status, 200)
    assert.ok(r.body.items.length >= 1)
    assert.equal(r.body.items[0].actor.name, 'Mo Derator')
    assert.ok(r.body.actions.includes('user.role.changed'))
  })
})

describe('statistics', () => {
  test('counts come from the database for the chosen range', async () => {
    const today = new Date().toISOString().slice(0, 10)
    const weekAgo = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10)
    const r = await call('GET', `/admin/stats?from=${weekAgo}&to=${today}`, admin.cookie)
    assert.equal(r.status, 200)
    assert.equal(r.body.users.total, await UserModel.countDocuments())
    assert.equal(r.body.users.newInRange, 4)
    assert.equal(r.body.users.registrations.interval, 'day')
    assert.equal(r.body.users.registrations.buckets.length, 7)
    assert.equal(r.body.users.registrations.buckets.reduce((n: number, b: { count: number }) => n + b.count, 0), 4)
    assert.equal(r.body.content.careers.total, 13)
    assert.ok(r.body.content.resources.published > 0)
    assert.equal(r.body.ai.requests, 0)
    assert.equal(r.body.ai.estimatedCostUsd, null)
    assert.ok(r.body.users.active >= 4)
  })

  test('bad ranges are refused', async () => {
    assert.equal((await call('GET', '/admin/stats?from=2026-05-01&to=2026-04-01', admin.cookie)).status, 400)
    assert.equal((await call('GET', '/admin/stats?from=2020-01-01&to=2026-01-01', admin.cookie)).status, 400)
    assert.equal((await call('GET', '/admin/stats?from=yesterday', admin.cookie)).status, 400)
    const year = await call('GET', '/admin/stats?from=2026-01-01&to=2026-06-30', admin.cookie)
    assert.equal(year.body.users.registrations.interval, 'week')
  })

  test('the AI view reports an unconfigured provider without any key', async () => {
    const r = await call('GET', '/admin/ai/usage', admin.cookie)
    assert.equal(r.body.configured, false)
    assert.equal(r.body.problem, 'AI_PROVIDER is not set.')
    assert.ok(!('apiKey' in r.body) && !r.raw.toLowerCase().includes('api_key='))
  })
})

describe('platform settings', () => {
  const valid = {
    announcement: { active: true, message: 'New data engineering projects are live.', tone: 'info', linkUrl: '/projects', linkLabel: 'See projects' },
    maintenance: { active: false, message: '' },
    communityRules: [],
    moderation: { autoHoldReports: 2 },
  }

  test('defaults apply until an admin saves', async () => {
    const r = await call('GET', '/platform', null)
    assert.equal(r.body.announcement, null)
    assert.equal(r.body.communityRules.length, 4)
  })

  test('saved notices are public; invalid ones are refused', async () => {
    assert.equal((await call('PUT', '/admin/settings', admin.cookie, { ...valid, announcement: { ...valid.announcement, message: '' } })).status, 400)
    assert.equal((await call('PUT', '/admin/settings', admin.cookie, { ...valid, announcement: { ...valid.announcement, linkUrl: 'javascript:alert(1)' } })).status, 400)
    assert.equal((await call('PUT', '/admin/settings', mod.cookie, valid)).status, 403)
    const saved = await call('PUT', '/admin/settings', admin.cookie, valid)
    assert.equal(saved.status, 200)
    const pub = await call('GET', '/platform', null)
    assert.equal(pub.body.announcement.message, valid.announcement.message)
    assert.equal(pub.body.maintenance, null)
    assert.equal((await AuditLogModel.countDocuments({ action: 'settings.updated' })), 1)
  })

  test('the auto-hold threshold is used by reports', async () => {
    const post = await call('POST', '/community/posts', lea.cookie, { type: 'discussion', title: 'A post that two people report', body: 'Body text that is long enough to post.', career: null, tags: [] })
    assert.equal(post.status, 201)
    const id = post.body.post.id
    await call('POST', '/community/reports', sam.cookie, { targetType: 'post', targetId: id, reason: 'spam', details: '' })
    const second = await call('POST', '/community/reports', admin.cookie, { targetType: 'post', targetId: id, reason: 'spam', details: '' })
    assert.equal(second.body.held, true)
    assert.equal((await CommunityPostModel.findById(id))!.status, 'hidden')
  })
})

describe('moderation by moderators', () => {
  test('decisions are recorded with the note and shown in history', async () => {
    const queue = await call('GET', '/admin/community/reports?type=post', mod.cookie)
    const item = queue.body.items[0]
    assert.equal(item.author.name, 'Lea Learner')
    assert.equal(item.author.accountStatus, 'active')
    assert.equal((await call('GET', '/admin/community/reports?type=comment', mod.cookie)).body.items.length, 0)
    const r = await call('POST', '/admin/community/moderate', mod.cookie, { targetType: 'post', targetId: item.targetId, action: 'remove', note: 'Spam link.' })
    assert.equal(r.status, 200)
    const history = await call('GET', '/admin/community/reports?status=actioned', mod.cookie)
    assert.equal(history.body.items[0].resolution.note, 'Spam link.')
    assert.equal(history.body.items[0].resolution.by, 'Mo Derator')
    assert.equal(await AuditLogModel.countDocuments({ action: 'moderation.remove', targetId: item.targetId }), 1)
  })
})

describe('career and roadmap management', () => {
  const slug = 'frontend-development'

  test('editing a career makes it admin-managed and the sync leaves it alone', async () => {
    const r = await call('PATCH', `/admin/careers/${slug}`, admin.cookie, { tagline: 'Build the parts of the web people touch, edited by an admin.' })
    assert.equal(r.status, 200)
    assert.equal(r.body.career.managedBy, 'admin')
    const report = await syncCatalog()
    assert.ok(report.adminOwned.includes(slug))
    assert.equal((await call('GET', `/careers/${slug}`, null)).body.career.tagline, 'Build the parts of the web people touch, edited by an admin.')
    assert.equal((await call('PATCH', `/admin/careers/${slug}`, admin.cookie, { related: [slug] })).status, 400)
    assert.equal((await call('PATCH', `/admin/careers/${slug}`, admin.cookie, { duration: { label: 'x', minMonths: 9, maxMonths: 3 } })).status, 400)
    assert.equal((await call('PATCH', '/admin/careers/not-a-career', admin.cookie, { tagline: 'Whatever this would be.' })).status, 404)
  })

  test('draft careers leave the catalogue but their pages stay open', async () => {
    await call('PUT', `/admin/careers/${slug}/status`, admin.cookie, { status: 'draft' })
    const list = await call('GET', '/careers', null)
    assert.equal(list.body.careers.length, 12)
    const detail = await call('GET', `/careers/${slug}`, null)
    assert.equal(detail.status, 200)
    assert.equal(detail.body.career.listed, false)
    // Lea already follows it and may keep it; nobody can newly choose it.
    assert.equal((await call('PUT', '/careers/primary', lea.cookie, { slug })).status, 200)
    const other = await account('new@example.com', 'New Person')
    await UserModel.updateOne({ _id: other.id }, { $set: { 'profile.careerPath': null } })
    assert.equal((await call('PUT', '/careers/primary', other.cookie, { slug })).status, 404)
    // Signing up with it is allowed, but the draft path is not attached.
    const signup = await call('POST', '/auth/register', null, { fullName: 'Late Comer', email: 'late@example.com', password: 'a-long-pass-phrase-9', confirmPassword: 'a-long-pass-phrase-9', careerPath: slug })
    assert.equal(signup.status, 201)
    assert.equal(signup.body.user.profile.careerPath, null)
    await call('PUT', `/admin/careers/${slug}/status`, admin.cookie, { status: 'published' })
    assert.equal((await call('GET', '/careers', null)).body.careers.length, 13)
  })

  test('roadmap edits are validated and never drop completed topics silently', async () => {
    const initial = (await call('GET', `/admin/careers/${slug}`, admin.cookie)).body

    // Duplicate keys are refused.
    const dup = structuredClone(initial.roadmap)
    dup.stages[0].topics[0].key = dup.stages[0].topics[1].key
    assert.equal((await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: dup.stages, retiredTopicKeys: dup.retiredTopicKeys })).status, 400)

    // An admin adds an optional topic at the end of the last stage, and a learner completes it.
    const added = structuredClone(initial.roadmap)
    added.stages.at(-1).topics.push({
      key: 'admin-added-topic',
      title: 'Web performance budgets',
      summary: 'Set and keep performance budgets for real pages.',
      why: 'Slow pages lose users, so teams agree budgets up front.',
      prerequisites: [],
      concepts: ['Performance budgets'],
      outcome: 'You can set a budget and check a page against it.',
      hours: 4,
      optional: true,
      formerKeys: [],
    })
    const withTopic = await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: added.stages, retiredTopicKeys: added.retiredTopicKeys })
    assert.equal(withTopic.status, 200)
    assert.equal(withTopic.body.roadmap.version, initial.roadmap.version + 1)
    assert.equal(withTopic.body.career.managedBy, 'admin')
    assert.equal((await call('PUT', `/progress/${slug}/topics/admin-added-topic`, lea.cookie)).status, 200)

    // Removing the completed topic is refused...
    const without = structuredClone(initial.roadmap)
    const refused = await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: without.stages, retiredTopicKeys: without.retiredTopicKeys })
    assert.equal(refused.status, 409)
    assert.match(refused.body.error.message, /1 learner/)

    // ...renaming it keeps progress through its former key...
    const renamed = structuredClone(withTopic.body.roadmap)
    Object.assign(renamed.stages.at(-1).topics.at(-1), { key: 'performance-budgets', formerKeys: ['admin-added-topic'] })
    assert.equal((await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: renamed.stages, retiredTopicKeys: renamed.retiredTopicKeys })).status, 200)
    const usage = (await call('GET', `/admin/careers/${slug}`, admin.cookie)).body.usage
    assert.equal(usage.topics['performance-budgets'].completions, 1)

    // ...and removing it on purpose works once the key is retired. The completion record is kept.
    const ok = await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: without.stages, retiredTopicKeys: [...without.retiredTopicKeys, 'performance-budgets', 'admin-added-topic'] })
    assert.equal(ok.status, 200)
    const progress = await CareerProgressModel.findOne({ careerSlug: slug })
    assert.ok(progress!.completedTopics.some((t) => t.topicKey === 'admin-added-topic'))

    // Reordering topics within a stage saves (the roadmap body is larger than the general 20 KB limit).
    const reordered = structuredClone(ok.body.roadmap)
    const s0 = reordered.stages.find((s: { topics: Array<{ prerequisites: string[] }> }) => s.topics.length > 1 && s.topics.every((t) => t.prerequisites.length === 0))
    if (s0) {
      s0.topics.reverse()
      assert.ok(JSON.stringify(reordered).length > 20_000)
      assert.equal((await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: reordered.stages, retiredTopicKeys: reordered.retiredTopicKeys })).status, 200)
    }
  })

  test('topics that content links to cannot be removed', async () => {
    const detail = (await call('GET', `/admin/careers/${slug}`, admin.cookie)).body
    const linked = Object.entries(detail.usage.topics as Record<string, { links: unknown[] }>).find(([, u]) => u.links.length > 0)![0]
    const rm = structuredClone(detail.roadmap)
    for (const s of rm.stages) s.topics = s.topics.filter((t: { key: string }) => t.key !== linked)
    for (const s of rm.stages) for (const t of s.topics) t.prerequisites = t.prerequisites.filter((p: string) => p !== linked)
    const r = await call('PUT', `/admin/careers/${slug}/roadmap`, admin.cookie, { stages: rm.stages, retiredTopicKeys: [...rm.retiredTopicKeys, linked] })
    assert.equal(r.status, 409)
    assert.match(r.body.error.message, /Content still links/)
  })

  test('revert hands the career back to the authored content', async () => {
    const r = await call('POST', `/admin/careers/${slug}/revert`, admin.cookie)
    assert.equal(r.status, 200)
    assert.equal(r.body.career.managedBy, 'seed')
    assert.notEqual(r.body.career.tagline, 'Build the parts of the web people touch, edited by an admin.')
    const audit = await AuditLogModel.find({ targetType: 'career', targetId: slug }).lean()
    assert.ok(audit.some((a) => a.action === 'career.update') && audit.some((a) => a.action === 'career.roadmap.set') && audit.some((a) => a.action === 'career.revert.create'))
  })
})

describe('quiz and project management', () => {
  const question = (over: Record<string, unknown> = {}) => ({
    key: 'q1',
    type: 'single',
    prompt: 'Which element marks up the main content of a page?',
    options: [
      { key: 'a', text: '<main>' },
      { key: 'b', text: '<div>' },
    ],
    answer: ['a'],
    explanation: 'The main element identifies the primary content for assistive technology.',
    difficulty: 'beginner',
    topic: { career: 'frontend-development', topicKey: 'how-the-web-works' },
    ...over,
  })
  let topicKey = ''

  before(async () => {
    const detail = (await call('GET', '/admin/careers/frontend-development', admin.cookie)).body
    topicKey = detail.roadmap.stages[0].topics[0].key
  })

  test('quizzes are checked before they are saved and published', async () => {
    const base = { slug: 'admin-html-check', title: 'HTML structure check', description: 'A short check of semantic HTML.', kind: 'topic', careers: ['frontend-development'], technologies: ['HTML'], difficulty: 'beginner', minutes: 5, passingScore: 70 }
    const q = question({ topic: { career: 'frontend-development', topicKey } })
    assert.equal((await call('POST', '/admin/quizzes', admin.cookie, { ...base, questions: [{ ...q, answer: ['z'] }] })).status, 400)
    assert.equal((await call('POST', '/admin/quizzes', admin.cookie, { ...base, questions: [{ ...q, topic: { career: 'frontend-development', topicKey: 'no-such-topic' } }] })).status, 400)
    assert.equal((await call('POST', '/admin/quizzes', admin.cookie, { ...base, questions: [], status: 'published' })).status, 400)
    const created = await call('POST', '/admin/quizzes', admin.cookie, { ...base, questions: [q] })
    assert.equal(created.status, 201)
    assert.equal(created.body.quiz.status, 'draft')
    assert.equal((await call('GET', '/quizzes/admin-html-check', lea.cookie)).status, 404)
    await call('PUT', '/admin/quizzes/admin-html-check/status', admin.cookie, { status: 'published' })
    assert.equal((await call('GET', '/quizzes/admin-html-check', lea.cookie)).status, 200)
    const removed = await call('DELETE', '/admin/quizzes/admin-html-check', admin.cookie)
    assert.deepEqual(removed.body, { deleted: true, archived: false })
  })

  test('an edited seeded quiz is kept by the sync and archived rather than deleted', async () => {
    const list = await call('GET', '/admin/quizzes', admin.cookie)
    const seeded = list.body.items.find((i: { managedBy: string }) => i.managedBy === 'seed')
    const edit = await call('PATCH', `/admin/quizzes/${seeded.slug}`, admin.cookie, { title: 'Edited by an admin' })
    assert.equal(edit.status, 200)
    assert.equal(edit.body.quiz.managedBy, 'admin')
    const report = await syncQuizzes()
    assert.ok(report.adminOwned >= 1)
    assert.equal((await call('GET', `/admin/quizzes/${seeded.slug}`, admin.cookie)).body.quiz.title, 'Edited by an admin')
    assert.deepEqual((await call('DELETE', `/admin/quizzes/${seeded.slug}`, admin.cookie)).body, { deleted: false, archived: true })
  })

  test('projects: create, edit milestones, delete', async () => {
    const body = {
      slug: 'admin-landing-page',
      title: 'Accessible landing page',
      summary: 'Build a responsive, accessible landing page.',
      overview: 'You will build a landing page that works with a keyboard and a screen reader.',
      problem: 'Many landing pages ignore accessibility.',
      career: 'frontend-development',
      difficulty: 'beginner',
      hours: 8,
      skills: ['HTML'],
      technologies: ['HTML', 'CSS'],
      objectives: ['Use semantic HTML'],
      features: ['Hero section'],
      technicalRequirements: ['Valid HTML'],
      stack: ['HTML'],
      deliverables: ['A repository'],
      acceptanceCriteria: ['Passes an axe check'],
      prerequisites: [],
      stages: [],
      topics: [{ career: 'frontend-development', topicKey }],
      resources: [],
      milestones: [{ key: 'structure', title: 'Structure', summary: 'Write the HTML.', guidance: [], tasks: [{ key: 'write-html', title: 'Write the markup' }] }],
    }
    assert.equal((await call('POST', '/admin/projects', admin.cookie, { ...body, resources: ['no-such-resource'] })).status, 400)
    assert.equal((await call('POST', '/admin/projects', admin.cookie, { ...body, milestones: [{ ...body.milestones[0], tasks: [{ key: 'a', title: 'One' }, { key: 'a', title: 'Two' }] }] })).status, 400)
    const created = await call('POST', '/admin/projects', admin.cookie, body)
    assert.equal(created.status, 201)
    assert.equal(created.body.project.taskCount, 1)
    const edited = await call('PATCH', '/admin/projects/admin-landing-page', admin.cookie, {
      milestones: [{ key: 'structure', title: 'Structure', summary: 'Write the HTML.', guidance: [], tasks: [{ key: 'write-css', title: 'Style it' }, { key: 'check', title: 'Run an audit' }] }],
    })
    assert.equal(edited.body.project.taskCount, 2)
    assert.deepEqual(edited.body.removedTasks, ['write-html'])
    assert.deepEqual((await call('DELETE', '/admin/projects/admin-landing-page', admin.cookie)).body, { deleted: true, archived: false })
  })

  test('content changes are audited by field name only', async () => {
    const resources = await call('GET', '/admin/resources?pageSize=1', admin.cookie)
    const slug = resources.body.items[0].slug
    assert.equal((await call('PATCH', `/admin/resources/${slug}`, admin.cookie, { description: 'A rewritten description that is clearly long enough.' })).status, 200)
    const entry = await AuditLogModel.findOne({ action: 'resource.update', targetId: slug }).lean()
    assert.deepEqual(entry!.metadata.fields, ['description'])
    assert.ok(!JSON.stringify(entry).includes('rewritten'))
  })
})

describe('account deletion', () => {
  test('needs the password and the word DELETE', async () => {
    assert.equal((await call('POST', '/account/delete', sam.cookie, { password: 'wrong-password', confirm: 'DELETE' })).status, 400)
    assert.equal((await call('POST', '/account/delete', sam.cookie, { password: PASSWORD, confirm: 'delete' })).status, 400)
    assert.equal((await call('POST', '/account/delete', null, { password: PASSWORD, confirm: 'DELETE' })).status, 401)
  })

  test('removes the account and personal data, keeping other people’s threads intact', async () => {
    const gone = await account('gone@example.com', 'Gone Soon')
    const otherPost = await call('POST', '/community/posts', lea.cookie, { type: 'discussion', title: 'A thread that should survive', body: 'Someone else replies to this one.', career: null, tags: [] })
    const postId = otherPost.body.post.id
    const own = await call('POST', '/community/posts', gone.cookie, { type: 'discussion', title: 'My own post that should vanish', body: 'This disappears with the account.', career: null, tags: [] })
    await call('POST', `/community/posts/${postId}/comments`, gone.cookie, { body: 'A reply from someone who later leaves.' })
    await call('PUT', `/community/posts/${postId}/reactions/helpful`, gone.cookie)
    await call('PUT', `/community/members/${lea.id}/follow`, gone.cookie)
    await call('PUT', `/progress/frontend-development/topics/${(await call('GET', '/roadmaps/frontend-development', null)).body.roadmap.stages[0].topics[0].key}`, gone.cookie)
    assert.equal((await CommunityPostModel.findById(postId))!.reactions!.helpful, 1)

    const r = await call('POST', '/account/delete', gone.cookie, { password: PASSWORD, confirm: 'DELETE' })
    assert.equal(r.status, 200)
    assert.equal(await UserModel.countDocuments({ _id: gone.id }), 0)
    assert.equal((await call('GET', '/auth/me', gone.cookie)).status, 401)
    assert.equal(await CommunityPostModel.countDocuments({ _id: own.body.post.id }), 0)
    assert.equal(await CareerProgressModel.countDocuments({ user: gone.id }), 0)
    assert.equal(await CommunityReactionModel.countDocuments({ user: gone.id }), 0)
    const survivor = await CommunityPostModel.findById(postId)
    assert.equal(survivor!.reactions!.helpful, 0)
    assert.equal(survivor!.commentCount, 0)
    const reply = await CommunityCommentModel.findOne({ author: gone.id })
    assert.equal(reply!.deleted, true)
    assert.equal(reply!.body, '')
    assert.equal(await AuditLogModel.countDocuments({ action: 'account.deleted', targetId: gone.id }), 1)
    assert.equal((await login('gone@example.com')).status, 401)
  })

  test('the only admin cannot delete their account', async () => {
    await UserModel.updateOne({ _id: sam.id }, { $set: { role: 'learner' } })
    const r = await call('POST', '/account/delete', admin.cookie, { password: PASSWORD, confirm: 'DELETE' })
    assert.equal(r.status, 409)
    assert.equal(r.body.error.code, 'LAST_ADMIN')
  })
})

describe('production basics', () => {
  test('health reports the database state only', async () => {
    const r = await call('GET', '/health', null)
    assert.deepEqual(r.body, { status: 'ok', database: 'up' })
  })

  test('non-admin routes keep the 20 KB body limit', async () => {
    const r = await call('PATCH', '/profile/me', lea.cookie, { bio: 'x'.repeat(25_000) })
    assert.equal(r.status, 413)
  })

  test('requests from other origins cannot change anything', async () => {
    const res = await fetch(`${baseUrl}/admin/settings`, { method: 'PUT', headers: { origin: 'https://evil.example', cookie: admin.cookie, 'content-type': 'application/json' }, body: '{}' })
    assert.equal(res.status, 403)
  })
})
