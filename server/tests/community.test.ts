/**
 * CAIRN Connect against a real MongoDB: posts, feed views, comments and
 * replies, reactions, bookmarks, follows, member profiles and privacy,
 * project sharing, reports and moderation, and the activity events left for
 * notifications.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_COMMUNITY_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_community'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { UserModel } = await import('../src/modules/users/user.model.js')
const { PortfolioEntryModel } = await import('../src/modules/portfolio/portfolioEntry.model.js')
const { CommunityReactionModel, CommunityReportModel, UserFollowModel } = await import('../src/modules/community/community.models.js')
const { onActivity } = await import('../src/modules/events/activity.js')
const { default: bcrypt } = await import('bcrypt')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>
const PASSWORD = 'trail-head-42'

async function call(method: string, path: string, cookie: string | null, body?: unknown) {
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (cookie) headers.cookie = cookie
  if (body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

async function member(email: string, profile: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const user = await UserModel.create({ email, passwordHash: await bcrypt.hash(PASSWORD, 4), profile: { fullName: 'Someone', ...profile }, ...extra })
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST', headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })
  assert.equal(res.status, 200)
  return { id: String(user._id), cookie: res.headers.get('set-cookie')!.split(';')[0]! }
}

const events: Array<{ type: string; recipient: string; actor: string }> = []
onActivity((e) => void events.push({ type: e.type, recipient: String(e.recipient), actor: String(e.actor) }))

type M = Awaited<ReturnType<typeof member>>
let ana: M, ben: M, cy: M, dee: M, eve: M, fay: M, admin: M
let publicEntry = ''
let privateEntry = ''

const post = (who: M, over: Record<string, unknown> = {}) =>
  call('POST', '/community/posts', who.cookie, {
    type: 'discussion',
    title: `How do you structure CSS? ${randomBytes(3).toString('hex')}`,
    body: 'I keep ending up with one huge stylesheet. What works for you on bigger projects?',
    career: 'frontend-development',
    tags: ['css', 'Architecture'],
    ...over,
  })

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  ana = await member('ana@example.com', { fullName: 'Ana Ruiz', careerPath: 'frontend-development', bio: 'Learning React.', skills: ['CSS'], githubUrl: 'https://github.com/ana' }, { portfolio: { handle: 'ana-ruiz', visibility: 'public', showLinks: true } })
  ben = await member('ben@example.com', { fullName: 'Ben Ode', careerPath: 'backend-development', bio: 'Private bio', skills: ['Go'] })
  cy = await member('cy@example.com', { fullName: 'Cy Park' })
  dee = await member('dee@example.com', { fullName: 'Dee Lane' })
  eve = await member('eve@example.com', { fullName: 'Eve Moss' })
  fay = await member('fay@example.com', { fullName: 'Fay Hart' })
  admin = await member('admin@example.com', { fullName: 'Mod Erator' }, { role: 'admin' })
  publicEntry = String((await PortfolioEntryModel.create({ user: ana.id, kind: 'external', title: 'Weather app', description: 'A small weather app.', repoUrl: 'https://github.com/ana/weather', visibility: 'public' }))._id)
  privateEntry = String((await PortfolioEntryModel.create({ user: ana.id, kind: 'external', title: 'Secret thing', description: 'Not shared.', visibility: 'private' }))._id)
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('access', () => {
  test('every community endpoint needs a signed-in member', async () => {
    for (const [method, path] of [['GET', '/community/posts'], ['POST', '/community/posts'], ['GET', '/community/spaces'], ['GET', `/community/members/${ana.id}`], ['POST', '/community/reports']] as const) {
      assert.equal((await call(method, path, null, method === 'POST' ? {} : undefined)).status, 401, path)
    }
  })
  test('moderation is for admins only', async () => {
    assert.equal((await call('GET', '/admin/community/reports', ana.cookie)).status, 403)
    assert.equal((await call('GET', '/admin/community/reports', admin.cookie)).status, 200)
  })
})

describe('posts', () => {
  test('create validates, normalises tags and strips unsafe characters', async () => {
    const bad = await call('POST', '/community/posts', fay.cookie, { type: 'discussion', title: 'Hi', body: 'short', tags: [] })
    assert.equal(bad.status, 400)
    assert.ok(bad.body.error.fieldErrors.title && bad.body.error.fieldErrors.body)
    const scripted = await post(fay, { body: 'Look at [this](javascript:alert(1)) please, it is a link.' })
    assert.equal(scripted.status, 400)
    const spammy = await post(fay, { body: Array.from({ length: 9 }, (_, i) => `https://spam${i}.example.com`).join(' ') })
    assert.equal(spammy.status, 400)
    const ok = await post(fay, { title: 'Hidden\u202Echaracters\u0007 in a title', tags: ['#CSS', 'css', 'Big Projects'] })
    assert.equal(ok.status, 201)
    assert.equal(ok.body.post.title, 'Hiddencharacters in a title')
    assert.deepEqual(ok.body.post.tags, ['css', 'big-projects'])
    assert.equal(ok.body.post.author.name, 'Fay Hart')
    assert.equal(ok.body.post.career.title.length > 0, true)
    assert.ok(!JSON.stringify(ok.body).includes('fay@example.com'), 'no email exposed')
  })

  test('the same post twice in a day is refused', async () => {
    const body = { title: 'Is TypeScript worth it for beginners?', body: 'I am three weeks into JavaScript. Should I switch now or wait?' }
    assert.equal((await post(cy, body)).status, 201)
    assert.equal((await post(cy, body)).status, 409)
  })

  test('only the author can edit or delete; edits are marked', async () => {
    const p = (await post(ana)).body.post
    assert.equal((await call('PUT', `/community/posts/${p.id}`, ben.cookie, { type: 'discussion', title: 'Taken over by Ben', body: 'This should never be saved by someone else.' })).status, 403)
    assert.equal((await call('DELETE', `/community/posts/${p.id}`, ben.cookie)).status, 403)
    const edited = await call('PUT', `/community/posts/${p.id}`, ana.cookie, { type: 'question', title: 'How do you structure CSS files?', body: 'Edited: what folder structure do you use for CSS?', career: 'frontend-development', tags: ['css'] })
    assert.equal(edited.status, 200)
    assert.equal(edited.body.post.type, 'question')
    assert.ok(edited.body.post.editedAt)
    assert.equal((await call('DELETE', `/community/posts/${p.id}`, ana.cookie)).status, 204)
    assert.equal((await call('GET', `/community/posts/${p.id}`, ana.cookie)).status, 404)
  })

  test('showcases share only the author’s own public portfolio projects', async () => {
    assert.equal((await post(ana, { type: 'showcase', title: 'My first finished project' })).status, 400, 'needs a project or link')
    assert.equal((await post(ana, { type: 'showcase', title: 'Sharing a private project', projectId: privateEntry })).status, 400)
    assert.equal((await post(ben, { type: 'showcase', title: 'Sharing someone else’s project', projectId: publicEntry })).status, 400)
    const ok = await post(ana, { type: 'showcase', title: 'Weather app built with fetch', projectId: publicEntry })
    assert.equal(ok.status, 201)
    assert.equal(ok.body.post.project.title, 'Weather app')
    assert.equal(ok.body.post.project.repoUrl, 'https://github.com/ana/weather')
    // The project is read live: when Ana makes it private, it disappears from the post.
    await PortfolioEntryModel.updateOne({ _id: publicEntry }, { $set: { visibility: 'private' } })
    assert.equal((await call('GET', `/community/posts/${ok.body.post.id}`, ben.cookie)).body.post.project, null)
    await PortfolioEntryModel.updateOne({ _id: publicEntry }, { $set: { visibility: 'public' } })
    const links = await post(ben, { type: 'showcase', title: 'API with Go and Postgres', repoUrl: 'https://github.com/ben/api', liveUrl: 'http://insecure.example.com' })
    assert.equal(links.status, 400, 'live link must be https')
    const mine = await call('GET', '/community/my-projects', ana.cookie)
    assert.deepEqual(mine.body.projects.map((p: { title: string }) => p.title), ['Weather app'])
  })
})

describe('feed', () => {
  test('views, filters, search and pagination', async () => {
    await post(ben, { type: 'question', title: 'How do I paginate a REST API?', body: 'Offset or cursor pagination for a list of orders?', career: 'backend-development', tags: ['api'] })
    await post(dee, { type: 'update', title: 'Finished the HTML stage today', body: 'Semantic HTML finally clicked for me after the forms topic.', career: 'frontend-development', tags: ['html'] })
    const latest = await call('GET', '/community/posts', ana.cookie)
    assert.equal(latest.status, 200)
    assert.ok(latest.body.posts.length >= 4)
    assert.ok(latest.body.posts.every((p: { excerpt: string; body?: string }) => typeof p.excerpt === 'string' && p.body === undefined))
    const backend = await call('GET', '/community/posts?career=backend-development', ana.cookie)
    assert.ok(backend.body.posts.length >= 1 && backend.body.posts.every((p: { career: { slug: string } }) => p.career.slug === 'backend-development'))
    const questions = await call('GET', '/community/posts?view=questions', ana.cookie)
    assert.ok(questions.body.posts.every((p: { type: string }) => p.type === 'question'))
    const found = await call('GET', '/community/posts?q=paginate', ana.cookie)
    assert.equal(found.body.posts[0].title, 'How do I paginate a REST API?')
    const tagged = await call('GET', '/community/posts?tag=html', ana.cookie)
    assert.equal(tagged.body.posts.length, 1)
    const trending = await call('GET', '/community/posts?view=trending', ana.cookie)
    assert.equal(trending.status, 200)

    for (let i = 0; i < 9; i++) await post(eve, { title: `Daily learning log entry number ${i}`, body: `Today I practised flexbox layouts, exercise ${i}.`, type: 'update' })
    for (let i = 0; i < 12; i++) await post(i % 2 ? dee : cy, { title: `Practice question set ${i} on CSS grid`, body: `Working through grid exercise ${i} and taking notes.` })
    const page1 = await call('GET', '/community/posts', ana.cookie)
    const page2 = await call('GET', '/community/posts?page=2', ana.cookie)
    assert.equal(page1.body.posts.length, 20)
    assert.equal(page1.body.hasMore, true)
    const ids = new Set(page1.body.posts.map((p: { id: string }) => p.id))
    assert.ok(page2.body.posts.every((p: { id: string }) => !ids.has(p.id)), 'no repeats across pages')
    assert.ok(page1.body.total > 20)
  })

  test('career spaces come from the existing career catalogue with real counts', async () => {
    const spaces = await call('GET', '/community/spaces', ana.cookie)
    assert.equal(spaces.body.spaces.length, 13)
    const backend = spaces.body.spaces.find((s: { slug: string }) => s.slug === 'backend-development')
    assert.ok(backend.posts >= 1 && backend.questions >= 1)
    const tags = await call('GET', '/community/tags', ana.cookie)
    assert.ok(tags.body.tags.some((t: { tag: string }) => t.tag === 'css'))
  })
})

describe('comments, reactions and bookmarks', () => {
  let question = ''
  let first = ''
  test('comments and one-level replies, with activity events', async () => {
    question = (await post(ana, { type: 'question', title: 'Why does my flex item overflow?', body: 'A long word pushes my card wider than the container.' })).body.post.id
    events.length = 0
    const c1 = await call('POST', `/community/posts/${question}/comments`, ben.cookie, { body: 'Try `min-width: 0` on the flex item.' })
    assert.equal(c1.status, 201)
    first = c1.body.comments[0].id
    const reply = await call('POST', `/community/posts/${question}/comments`, ana.cookie, { body: 'That fixed it, thank you!', parentId: first })
    const replyId = reply.body.comments[0].replies[0].id
    // A reply to a reply joins the same thread.
    const nested = await call('POST', `/community/posts/${question}/comments`, cy.cookie, { body: 'Also overflow-wrap: anywhere helps.', parentId: replyId })
    const thread = nested.body.comments[0]
    assert.equal(thread.replies.length, 2)
    assert.equal(thread.replies[1].parentId, first)
    assert.equal(thread.replies[1].replyTo.name, 'Ana Ruiz')
    const p = await call('GET', `/community/posts/${question}`, ana.cookie)
    assert.equal(p.body.post.commentCount, 3)
    assert.deepEqual(
      events.map((e) => e.type),
      // Ben's comment tells Ana; Ana's reply tells Ben; Cy's reply tells Ana once (she is both the post and parent author).
      ['community.post.commented', 'community.comment.replied', 'community.comment.replied'],
    )
    assert.ok(events.every((e) => e.recipient !== e.actor), 'no self notifications')
  })

  test('only the author edits or deletes a comment; deleting with replies leaves a placeholder', async () => {
    assert.equal((await call('PATCH', `/community/comments/${first}`, cy.cookie, { body: 'Hijacked' })).status, 403)
    assert.equal((await call('DELETE', `/community/comments/${first}`, cy.cookie)).status, 403)
    const edited = await call('PATCH', `/community/comments/${first}`, ben.cookie, { body: 'Try `min-width: 0` on the flex child.' })
    assert.ok(edited.body.comments[0].editedAt)
    const del = await call('DELETE', `/community/comments/${first}`, ben.cookie)
    assert.equal(del.body.comments[0].placeholder, 'deleted')
    assert.equal(del.body.comments[0].body, null)
    assert.equal(del.body.comments[0].replies.length, 2)
    assert.equal((await call('GET', `/community/posts/${question}`, ana.cookie)).body.post.commentCount, 2)
  })

  test('accepted answer: only the asker, only someone else’s reply', async () => {
    const comments = (await call('GET', `/community/posts/${question}/comments`, ana.cookie)).body.comments[0].replies
    const anasReply = comments.find((c: { author: { name: string } }) => c.author.name === 'Ana Ruiz').id
    const cysReply = comments.find((c: { author: { name: string } }) => c.author.name === 'Cy Park').id
    assert.equal((await call('PUT', `/community/posts/${question}/accepted`, ben.cookie, { commentId: cysReply })).status, 403)
    assert.equal((await call('PUT', `/community/posts/${question}/accepted`, ana.cookie, { commentId: anasReply })).status, 400)
    const ok = await call('PUT', `/community/posts/${question}/accepted`, ana.cookie, { commentId: cysReply })
    assert.equal(ok.body.post.answered, true)
    const unanswered = await call('GET', '/community/posts?view=questions&unanswered=true', ana.cookie)
    assert.ok(!unanswered.body.posts.some((p: { id: string }) => p.id === question))
  })

  test('reactions: no duplicates, removable, not on your own content', async () => {
    assert.equal((await call('PUT', `/community/posts/${question}/reactions/helpful`, ana.cookie)).status, 400)
    const a = await call('PUT', `/community/posts/${question}/reactions/helpful`, ben.cookie)
    const again = await call('PUT', `/community/posts/${question}/reactions/helpful`, ben.cookie)
    assert.equal(a.body.reactions.helpful, 1)
    assert.equal(again.body.reactions.helpful, 1, 'duplicate reaction ignored')
    await call('PUT', `/community/posts/${question}/reactions/insightful`, ben.cookie)
    await call('PUT', `/community/posts/${question}/reactions/helpful`, cy.cookie)
    const off = await call('DELETE', `/community/posts/${question}/reactions/helpful`, ben.cookie)
    assert.deepEqual(off.body.reactions, { helpful: 1, insightful: 1, celebrate: 0 })
    assert.deepEqual(off.body.myReactions, ['insightful'])
    assert.equal(await CommunityReactionModel.countDocuments({ target: question }), 2)
    assert.equal((await call('PUT', `/community/posts/${question}/reactions/love`, ben.cookie)).status, 400)
    const replies = (await call('GET', `/community/posts/${question}/comments`, ben.cookie)).body.comments[0].replies
    const r = await call('PUT', `/community/comments/${replies[0].id}/reactions/helpful`, ben.cookie)
    assert.equal(r.body.reactions.helpful, 1)
  })

  test('bookmarks: saved view, idempotent, removable', async () => {
    await call('PUT', `/community/posts/${question}/bookmark`, ben.cookie)
    await call('PUT', `/community/posts/${question}/bookmark`, ben.cookie)
    const saved = await call('GET', '/community/posts?view=saved', ben.cookie)
    assert.equal(saved.body.posts.length, 1)
    assert.equal(saved.body.posts[0].bookmarked, true)
    await call('DELETE', `/community/posts/${question}/bookmark`, ben.cookie)
    assert.equal((await call('GET', '/community/posts?view=saved', ben.cookie)).body.posts.length, 0)
  })
})

describe('members and following', () => {
  test('follow once, unfollow, no self-follow, following feed', async () => {
    events.length = 0
    assert.equal((await call('PUT', `/community/members/${ana.id}/follow`, ana.cookie)).status, 400)
    await call('PUT', `/community/members/${ana.id}/follow`, ben.cookie)
    const twice = await call('PUT', `/community/members/${ana.id}/follow`, ben.cookie)
    assert.equal(twice.body.followers, 1)
    assert.equal(await UserFollowModel.countDocuments({ following: ana.id }), 1)
    assert.deepEqual(events.map((e) => e.type), ['community.user.followed'], 'one event for one follow')
    const feed = await call('GET', '/community/posts?view=following', ben.cookie)
    assert.ok(feed.body.posts.length > 0 && feed.body.posts.every((p: { author: { id: string } }) => p.author.id === ana.id))
    const list = await call('GET', `/community/members/${ana.id}/followers`, cy.cookie)
    assert.equal(list.body.members[0].name, 'Ben Ode')
    await call('DELETE', `/community/members/${ana.id}/follow`, ben.cookie)
    assert.equal((await call('GET', '/community/posts?view=following', ben.cookie)).body.posts.length, 0)
  })

  test('profiles show portfolio details only when the portfolio is public', async () => {
    const pub = await call('GET', `/community/members/${ana.id}`, ben.cookie)
    assert.equal(pub.body.member.name, 'Ana Ruiz')
    assert.equal(pub.body.publicProfile.bio, 'Learning React.')
    assert.equal(pub.body.publicProfile.links.github, 'https://github.com/ana')
    assert.deepEqual(pub.body.publicProfile.projects.map((p: { title: string }) => p.title), ['Weather app'])
    const priv = await call('GET', `/community/members/${ben.id}`, ana.cookie)
    assert.equal(priv.body.publicProfile, null)
    assert.ok(!JSON.stringify(priv.body).includes('Private bio') && !JSON.stringify(priv.body).includes('ben@example.com'))
    assert.equal((await call('GET', '/community/members/000000000000000000000000', ana.cookie)).status, 404)
    const posts = await call('GET', `/community/posts?view=member&member=${ana.id}`, ben.cookie)
    assert.ok(posts.body.posts.every((p: { author: { id: string } }) => p.author.id === ana.id))
  })
})

describe('reports and moderation', () => {
  let target = ''
  test('report once, not your own, "other" needs details', async () => {
    target = (await post(fay, { title: 'Buy cheap followers now at my site', body: 'Totally legit offer for everyone in the community here.' })).body.post.id
    assert.equal((await call('POST', '/community/reports', fay.cookie, { targetType: 'post', targetId: target, reason: 'spam' })).status, 400)
    assert.equal((await call('POST', '/community/reports', ana.cookie, { targetType: 'post', targetId: target, reason: 'other' })).status, 400)
    assert.equal((await call('POST', '/community/reports', ana.cookie, { targetType: 'post', targetId: target, reason: 'spam' })).status, 201)
    assert.equal((await call('POST', '/community/reports', ana.cookie, { targetType: 'post', targetId: target, reason: 'spam' })).status, 409)
    const stored = await CommunityReportModel.findOne({ target })
    assert.equal(stored?.reason, 'spam')
    assert.ok(stored?.createdAt)
  })

  test('three reports hold the post; admin removes; author is told why; others get 404', async () => {
    await call('POST', '/community/reports', ben.cookie, { targetType: 'post', targetId: target, reason: 'spam' })
    const third = await call('POST', '/community/reports', cy.cookie, { targetType: 'post', targetId: target, reason: 'spam', details: 'Advertising' })
    assert.equal(third.body.held, true)
    assert.equal((await call('GET', `/community/posts/${target}`, dee.cookie)).status, 404)
    const own = await call('GET', `/community/posts/${target}`, fay.cookie)
    assert.equal(own.body.post.status, 'hidden')
    assert.ok(own.body.post.moderationNote)
    assert.ok(!(await call('GET', '/community/posts', dee.cookie)).body.posts.some((p: { id: string }) => p.id === target))
    const blocked = await call('POST', `/community/posts/${target}/comments`, dee.cookie, { body: 'Can I reply?' })
    assert.equal(blocked.status, 404, JSON.stringify(blocked.body))

    const queue = await call('GET', '/admin/community/reports', admin.cookie)
    const item = queue.body.items.find((i: { targetId: string }) => i.targetId === target)
    assert.equal(item.reports.length, 3)
    events.length = 0
    const removed = await call('POST', '/admin/community/moderate', admin.cookie, { targetType: 'post', targetId: target, action: 'remove' })
    assert.equal(removed.body.reportsResolved, 3)
    assert.deepEqual(events.map((e) => e.type), ['community.content.moderated'])
    assert.equal((await call('GET', '/admin/community/reports', admin.cookie)).body.items.filter((i: { targetId: string }) => i.targetId === target).length, 0)
    assert.equal((await call('PUT', `/community/posts/${target}`, fay.cookie, { type: 'discussion', title: 'Trying to edit removed post', body: 'Should not be possible after removal.' })).status, 404)
  })

  test('comments can be hidden and restored by an admin', async () => {
    const p = (await post(dee, { title: 'Favourite CSS reset these days?', body: 'Which reset or normalise do you start projects with?' })).body.post.id
    const c = (await call('POST', `/community/posts/${p}/comments`, cy.cookie, { body: 'Something rude here.' })).body.comments[0].id
    await call('POST', '/community/reports', dee.cookie, { targetType: 'comment', targetId: c, reason: 'harassment' })
    await call('POST', '/admin/community/moderate', admin.cookie, { targetType: 'comment', targetId: c, action: 'hide' })
    const seen = await call('GET', `/community/posts/${p}/comments`, ana.cookie)
    assert.equal(seen.body.comments[0].placeholder, 'hidden')
    assert.equal(seen.body.comments[0].body, null)
    assert.equal((await call('GET', `/community/posts/${p}`, ana.cookie)).body.post.commentCount, 0)
    await call('POST', '/admin/community/moderate', admin.cookie, { targetType: 'comment', targetId: c, action: 'restore' })
    assert.equal((await call('GET', `/community/posts/${p}/comments`, ana.cookie)).body.comments[0].body, 'Something rude here.')
  })
})
