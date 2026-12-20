/**
 * Phase 10 against a real MongoDB: learning activity tracking, streaks and
 * time zones, goals, achievements, notifications (community events, read
 * state, preferences), reminders and weekly summaries, the scheduled sweep,
 * and accountability partners with their privacy rules.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_ACCOUNTABILITY_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_accountability'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
process.env.CRON_SECRET = 'test-cron-secret-value-123456'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { default: bcrypt } = await import('bcrypt')
const { addDays, serverToday, toIsoDate } = await import('../src/lib/dates.js')
const { localParts } = await import('../src/lib/timezone.js')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { syncResources } = await import('../src/modules/resources/resource.sync.js')
const { syncCourses } = await import('../src/modules/courses/course.sync.js')
const { syncQuizzes } = await import('../src/modules/quizzes/quiz.sync.js')
const { CareerPathModel } = await import('../src/modules/careers/careerPath.model.js')
const { CareerProgressModel } = await import('../src/modules/careers/careerProgress.model.js')
const { RoadmapModel } = await import('../src/modules/careers/roadmap.model.js')
const { CourseModel } = await import('../src/modules/courses/course.model.js')
const { QuizModel } = await import('../src/modules/quizzes/quiz.model.js')
const { UserModel } = await import('../src/modules/users/user.model.js')
const { computeStreak } = await import('../src/modules/learning/streaks.js')
const { syncActivities } = await import('../src/modules/learning/activity.sync.js')
const { refreshLearning } = await import('../src/modules/learning/tracking.service.js')
const { LearningActivityModel, UserAchievementModel } = await import('../src/modules/learning/tracking.models.js')
const { NotificationModel } = await import('../src/modules/notifications/notification.model.js')
const { runDueReminders, sweepReminders } = await import('../src/modules/notifications/reminders.js')

let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>
const PASSWORD = 'trail-head-42'

async function call(method: string, path: string, cookie: string | null, body?: unknown, headers: Record<string, string> = {}) {
  const h: Record<string, string> = { origin: 'http://localhost:5173', ...headers }
  if (cookie) h.cookie = cookie
  if (body !== undefined) h['content-type'] = 'application/json'
  const res = await fetch(`${baseUrl}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

async function member(email: string, fullName: string, extra: Record<string, unknown> = {}) {
  const user = await UserModel.create({ email, passwordHash: await bcrypt.hash(PASSWORD, 4), profile: { fullName, careerPath: 'frontend-development' }, ...extra })
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST', headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })
  assert.equal(res.status, 200)
  return { id: String(user._id), _id: user._id, cookie: res.headers.get('set-cookie')!.split(';')[0]! }
}
type M = Awaited<ReturnType<typeof member>>

const today = toIsoDate(serverToday())
const daysAgo = (n: number) => toIsoDate(addDays(serverToday(), -n))
const doc = async (m: M) => (await UserModel.findById(m._id))!
const notes = (m: M, type?: string) => NotificationModel.find({ user: m._id, ...(type ? { type } : {}) }).lean()

let topics: string[] = []

before(async () => {
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  await syncResources()
  await syncCourses()
  await syncQuizzes()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  const career = await CareerPathModel.findOne({ slug: 'frontend-development' }).lean()
  const roadmap = await RoadmapModel.findOne({ careerPath: career!._id }).lean()
  topics = roadmap!.stages.flatMap((s) => s.topics.map((t) => t.key))
})

after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('streak rules', () => {
  test('consecutive days build a streak; a missed day breaks it; yesterday keeps it alive', () => {
    const s = computeStreak(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06'], '2027-01-07')
    assert.equal(s.current, 2)
    assert.equal(s.longest, 3)
    assert.equal(s.lastActiveDate, '2027-01-06')
    assert.equal(s.activeToday, false)
    assert.equal(s.reached.get(3), '2027-01-03')
    assert.equal(s.reached.has(7), false)
  })

  test('a whole missed day ends the current streak; duplicates and future days do not count', () => {
    assert.equal(computeStreak(['2027-01-01', '2027-01-02'], '2027-01-04').current, 0)
    const s = computeStreak(['2027-01-04', '2027-01-04', '2027-01-05', '2027-01-09'], '2027-01-05')
    assert.equal(s.current, 2)
    assert.equal(s.longest, 2)
    assert.equal(s.activeToday, true)
  })

  test('months and years roll over correctly', () => {
    assert.equal(computeStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01').current, 3)
    assert.equal(computeStreak(['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01').current, 3)
  })

  test('an empty history is an empty streak', () => {
    assert.deepEqual({ ...computeStreak([], '2027-01-01'), reached: null }, { current: 0, longest: 0, lastActiveDate: null, activeToday: false, reached: null })
  })
})

describe('time zones', () => {
  test('local dates follow the learner’s zone', () => {
    const instant = new Date('2027-01-05T20:30:00Z')
    assert.equal(localParts(instant, 'Asia/Karachi').date, '2027-01-06')
    assert.equal(localParts(instant, 'America/Los_Angeles').date, '2027-01-05')
    assert.equal(localParts(instant, 'Not/AZone').date, '2027-01-05') // unknown zones fall back to UTC
    assert.equal(localParts(new Date('2027-01-04T00:00:00Z'), 'UTC').weekday, 0) // Monday
  })

  test('the same completion is dated on the learner’s own calendar day', async () => {
    const karachi = await UserModel.create({ email: 'tz1@example.com', passwordHash: 'x', profile: { fullName: 'Tz One' } })
    const la = await UserModel.create({ email: 'tz2@example.com', passwordHash: 'x', profile: { fullName: 'Tz Two' } })
    const completedAt = new Date('2027-01-05T20:30:00Z')
    for (const u of [karachi, la]) await CareerProgressModel.create({ user: u._id, careerSlug: 'frontend-development', completedTopics: [{ topicKey: topics[0], completedAt }] })
    await syncActivities(karachi._id, 'Asia/Karachi')
    await syncActivities(la._id, 'America/Los_Angeles')
    assert.equal((await LearningActivityModel.findOne({ user: karachi._id }).lean())!.date, '2027-01-06')
    assert.equal((await LearningActivityModel.findOne({ user: la._id }).lean())!.date, '2027-01-05')
  })

  test('a learner can save their zone; invalid zones are refused', async () => {
    const m = await member('zone@example.com', 'Zed Zone')
    assert.equal((await call('PUT', '/learning/timezone', m.cookie, { timezone: 'Mars/Olympus' })).status, 400)
    assert.equal((await call('PUT', '/learning/timezone', m.cookie, { timezone: 'Europe/London' })).status, 200)
    assert.equal((await doc(m)).settings!.timezone, 'Europe/London')
    const me = await call('GET', '/auth/me', m.cookie)
    assert.equal(me.body.user.timezone, 'Europe/London')
  })
})

describe('learning activity tracking', () => {
  let ana: M

  before(async () => {
    ana = await member('ana@example.com', 'Ana Ruiz')
  })

  test('guests cannot read progress, notifications or partners', async () => {
    for (const path of ['/learning/overview', '/learning/activities', '/notifications', '/notifications/unread-count', '/partners'])
      assert.equal((await call('GET', path, null)).status, 401, path)
  })

  test('a new learner starts with nothing: no fake streak, activity or achievements', async () => {
    const o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.status, 200)
    assert.equal(o.body.streak.current, 0)
    assert.equal(o.body.streak.longest, 0)
    assert.equal(o.body.totals.activities, 0)
    assert.equal(o.body.recent.length, 0)
    assert.equal(o.body.achievements.earned.length, 0)
    assert.ok(o.body.achievements.remaining.length >= 10)
    assert.equal(o.body.week.goal.met, false)
    assert.equal(o.body.timezone, 'UTC')
    assert.equal(o.body.timezoneSet, false)
  })

  test('completing a roadmap topic records one activity, a streak day, an achievement and a notification', async () => {
    assert.equal((await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, ana.cookie)).status, 200)
    const o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.body.totals.activities, 1)
    assert.equal(o.body.recent[0].kind, 'topic')
    assert.equal(o.body.recent[0].date, today)
    assert.equal(o.body.recent[0].link, '/dashboard/roadmap/frontend-development')
    assert.equal(o.body.streak.current, 1)
    assert.equal(o.body.streak.activeToday, true)
    assert.equal(o.body.week.counts.topics, 1)
    assert.deepEqual(o.body.achievements.earned.map((a: { key: string }) => a.key), ['first-topic'])
    assert.equal((await notes(ana, 'achievement')).length, 1)
  })

  test('re-marking, undoing and redoing never duplicates; undone work stops counting', async () => {
    await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, ana.cookie)
    assert.equal(await LearningActivityModel.countDocuments({ user: ana._id }), 1)

    await call('DELETE', `/progress/frontend-development/topics/${topics[0]}`, ana.cookie)
    let o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.body.totals.activities, 0)
    assert.equal(o.body.streak.current, 0)

    await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, ana.cookie)
    o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.body.totals.activities, 1)
    assert.equal(await LearningActivityModel.countDocuments({ user: ana._id }), 1)
    // Earned once, announced once.
    assert.equal(await UserAchievementModel.countDocuments({ user: ana._id, key: 'first-topic' }), 1)
    assert.equal((await notes(ana, 'achievement')).length, 1)
  })

  test('a quiz retaken on the same day counts once', async () => {
    const quiz = await QuizModel.findOne({ status: 'published' }).lean()
    for (let i = 0; i < 2; i++) {
      const start = await call('POST', `/quizzes/${quiz!.slug}/attempts`, ana.cookie)
      assert.ok([200, 201].includes(start.status))
      assert.equal((await call('POST', `/quiz-attempts/${start.body.attempt.id}/submit`, ana.cookie, {})).status, 200)
    }
    const o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.body.week.counts.quizzes, 1)
    assert.ok(o.body.achievements.earned.some((a: { key: string }) => a.key === 'first-quiz'))
  })

  test('finishing every lesson completes the course once, with an achievement and a notification', async () => {
    const courses = await CourseModel.find({}).lean()
    const course = courses.sort((a, b) => a.modules.flatMap((m) => m.lessons).length - b.modules.flatMap((m) => m.lessons).length)[0]!
    assert.equal((await call('PUT', `/courses/${course.slug}/enrollment`, ana.cookie)).status, 200)
    const lessons = course.modules.flatMap((m) => m.lessons)
    for (const lesson of lessons) assert.equal((await call('PUT', `/courses/${course.slug}/lessons/${lesson.key}/completion`, ana.cookie)).status, 200)
    const o = await call('GET', '/learning/overview', ana.cookie)
    assert.equal(o.body.week.counts.lessons, lessons.length)
    assert.ok(o.body.achievements.earned.some((a: { key: string }) => a.key === 'first-course'))
    const done = await notes(ana, 'learning.course')
    assert.equal(done.length, 1)
    assert.equal(done[0]!.link, `/courses/${course.slug}`)
    // Course completion is not counted again as extra learning.
    assert.equal(o.body.totals.activities, 1 + 1 + lessons.length)
  })

  test('study sessions add time; a session backdated by days counts but cannot build a streak', async () => {
    const bea = await member('bea@example.com', 'Bea Long')
    assert.equal((await call('POST', '/learning/sessions', bea.cookie, { date: daysAgo(5), minutes: 40, topic: 'Old notes' })).status, 201)
    let o = await call('GET', '/learning/overview', bea.cookie)
    assert.equal(o.body.totals.activities, 1)
    assert.equal(o.body.totals.minutes, 40)
    assert.equal(o.body.streak.longest, 0)
    assert.equal(o.body.recent[0].countsForStreak, false)

    await call('POST', '/learning/sessions', bea.cookie, { date: daysAgo(1), minutes: 20, topic: 'Flexbox' })
    await call('POST', '/learning/sessions', bea.cookie, { date: today, minutes: 25, topic: 'Grid' })
    o = await call('GET', '/learning/overview', bea.cookie)
    assert.equal(o.body.streak.current, 2)
    assert.equal(o.body.week.today.minutes, 25)

    // Deleting a session removes it from progress.
    const session = (await call('GET', '/dashboard?today=' + today, bea.cookie)).body.learning.recentSessions.find((s: { topic: string }) => s.topic === 'Grid')
    assert.equal((await call('DELETE', `/learning/sessions/${session.id}`, bea.cookie)).status, 204)
    o = await call('GET', '/learning/overview', bea.cookie)
    assert.equal(o.body.week.today.minutes, 0)
    assert.equal(o.body.streak.activeToday, false)
  })

  test('activity history is paginated and private', async () => {
    const page = await call('GET', '/learning/activities?page=1', ana.cookie)
    assert.equal(page.status, 200)
    assert.ok(page.body.total >= 3)
    assert.equal(page.body.pageSize, 20)
    const other = await member('nosy@example.com', 'No Sy')
    assert.equal((await call('GET', '/learning/activities', other.cookie)).body.total, 0)
  })

  test('existing history is imported quietly: real achievements, no burst of old notifications', async () => {
    const old = await member('old@example.com', 'Olde Timer')
    const at = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000)
    await CareerProgressModel.create({
      user: old._id,
      careerSlug: 'frontend-development',
      completedTopics: [10, 9, 8].map((n, i) => ({ topicKey: topics[i + 1]!, completedAt: at(n) })),
    })
    const o = await call('GET', '/learning/overview', old.cookie)
    assert.equal(o.body.totals.activities, 3)
    assert.equal(o.body.streak.longest, 3)
    assert.equal(o.body.streak.current, 0)
    assert.deepEqual(o.body.achievements.earned.map((a: { key: string }) => a.key).sort(), ['first-topic', 'streak-3'])
    assert.equal((await notes(old)).length, 0)
  })
})

describe('goals', () => {
  let cam: M
  before(async () => {
    cam = await member('cam@example.com', 'Cam Diaz')
  })

  test('goals are validated, and saving part of them keeps the rest', async () => {
    assert.equal((await call('PUT', '/learning/goals', cam.cookie, { daysPerWeek: 9 })).status, 400)
    assert.equal((await call('PUT', '/learning/goals', cam.cookie, { weekly: { topics: 0 } })).status, 400)
    assert.equal((await call('PUT', '/learning/goals', cam.cookie, { weekly: { hacks: 2 } })).status, 400)
    let r = await call('PUT', '/learning/goals', cam.cookie, { dailyMinutes: 30, daysPerWeek: 4 })
    assert.equal(r.status, 200)
    r = await call('PUT', '/learning/goals', cam.cookie, { weekly: { topics: 1 } })
    assert.deepEqual(r.body.goals, { dailyMinutes: 30, weeklyMinutes: null, daysPerWeek: 4, weekly: { topics: 1, lessons: null, quizzes: null, milestones: null }, paused: false })
  })

  test('the weekly goal is met only when every target is met, recorded once and announced once', async () => {
    await call('PUT', '/learning/goals', cam.cookie, { daysPerWeek: null })
    await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, cam.cookie)
    let o = await call('GET', '/learning/overview', cam.cookie)
    assert.equal(o.body.week.goal.met, true)
    assert.deepEqual(o.body.week.goal.targets.map((t: { id: string }) => t.id), ['topics'])
    await call('GET', '/learning/overview', cam.cookie)
    assert.equal((await notes(cam, 'goal.weekly')).length, 1)
    assert.equal(o.body.goalWeeks, 1)
    assert.ok(o.body.achievements.earned.some((a: { key: string }) => a.key === 'first-weekly-goal'))

    // A second target not yet met means the goal is not met.
    await call('PUT', '/learning/goals', cam.cookie, { weekly: { lessons: 2 } })
    o = await call('GET', '/learning/overview', cam.cookie)
    assert.equal(o.body.week.goal.met, false)
    assert.deepEqual(o.body.week.goal.targets.find((t: { id: string }) => t.id === 'lessons'), { id: 'lessons', label: 'Course lessons', current: 0, target: 2, met: false })
  })

  test('daily goal: met by logged time when a time goal is set', async () => {
    let o = await call('GET', '/learning/overview', cam.cookie)
    assert.equal(o.body.week.today.met, false)
    await call('POST', '/learning/sessions', cam.cookie, { date: today, minutes: 30, topic: 'CSS' })
    o = await call('GET', '/learning/overview', cam.cookie)
    assert.equal(o.body.week.today.met, true)
  })

  test('paused goals are kept but not tracked', async () => {
    const r = await call('PUT', '/learning/goals', cam.cookie, { paused: true })
    assert.equal(r.body.goals.paused, true)
    assert.equal(r.body.goals.dailyMinutes, 30)
    const o = await call('GET', '/learning/overview', cam.cookie)
    assert.equal(o.body.week.goal.met, false)
    await call('PUT', '/learning/goals', cam.cookie, { paused: false })
  })
})

describe('notifications', () => {
  let dan: M, eli: M, fin: M
  let postId = ''

  before(async () => {
    dan = await member('dan@example.com', 'Dan Okafor')
    eli = await member('eli@example.com', 'Eli Brook')
    fin = await member('fin@example.com', 'Fin Gale')
    const p = await call('POST', '/community/posts', dan.cookie, { type: 'question', title: 'How do I centre a div in a grid?', body: 'I tried place-items but nothing moves. What am I missing here?', career: 'frontend-development', tags: ['css'] })
    assert.equal(p.status, 201)
    postId = p.body.post.id
  })

  test('community events notify the right person once, with a link and the actor', async () => {
    const c = await call('POST', `/community/posts/${postId}/comments`, eli.cookie, { body: 'Check that the parent actually has display: grid set.' })
    assert.equal(c.status, 201)
    const list = await call('GET', '/notifications', dan.cookie)
    assert.equal(list.body.notifications.length, 1)
    const n = list.body.notifications[0]
    assert.equal(n.type, 'community.post.commented')
    assert.equal(n.link, `/dashboard/community/posts/${postId}`)
    assert.equal(n.actor.name, 'Eli Brook')
    assert.equal(n.read, false)
    assert.ok(!JSON.stringify(n).includes('@example.com'))
    // The commenter is not notified about their own action.
    assert.equal((await notes(eli)).length, 0)
  })

  test('reactions and follows notify once per member, however often they are toggled', async () => {
    await call('PUT', `/community/posts/${postId}/reactions/helpful`, eli.cookie)
    await call('DELETE', `/community/posts/${postId}/reactions/helpful`, eli.cookie)
    await call('PUT', `/community/posts/${postId}/reactions/insightful`, eli.cookie)
    assert.equal((await notes(dan, 'community.post.reacted')).length, 1)
    await call('PUT', `/community/members/${dan.id}/follow`, eli.cookie)
    await call('DELETE', `/community/members/${dan.id}/follow`, eli.cookie)
    await call('PUT', `/community/members/${dan.id}/follow`, eli.cookie)
    assert.equal((await notes(dan, 'community.user.followed')).length, 1)
  })

  test('unread count, mark read, mark all read, delete and clear read', async () => {
    let count = await call('GET', '/notifications/unread-count', dan.cookie)
    assert.equal(count.body.unread, 3)
    const [first] = (await call('GET', '/notifications', dan.cookie)).body.notifications
    let r = await call('PATCH', `/notifications/${first.id}`, dan.cookie, { read: true })
    assert.equal(r.body.unread, 2)
    assert.equal((await call('GET', '/notifications?filter=unread', dan.cookie)).body.notifications.length, 2)
    r = await call('PATCH', `/notifications/${first.id}`, dan.cookie, { read: false })
    assert.equal(r.body.unread, 3)
    r = await call('POST', '/notifications/read-all', dan.cookie)
    assert.equal(r.body.unread, 0)
    assert.equal((await call('DELETE', `/notifications/${first.id}`, dan.cookie)).status, 200)
    assert.equal((await call('GET', '/notifications', dan.cookie)).body.total, 2)
    await call('DELETE', '/notifications/read', dan.cookie)
    count = await call('GET', '/notifications/unread-count', dan.cookie)
    assert.equal((await call('GET', '/notifications', dan.cookie)).body.total, 0)
  })

  test('nobody can read, change or delete someone else’s notifications', async () => {
    await call('POST', `/community/posts/${postId}/comments`, fin.cookie, { body: 'Also check the child does not have a fixed width.' })
    const [mine] = (await call('GET', '/notifications', dan.cookie)).body.notifications
    assert.equal((await call('PATCH', `/notifications/${mine.id}`, eli.cookie, { read: true })).status, 404)
    assert.equal((await call('DELETE', `/notifications/${mine.id}`, eli.cookie)).status, 404)
    assert.equal((await call('PATCH', '/notifications/not-an-id', dan.cookie, { read: true })).status, 404)
    assert.equal((await call('GET', '/notifications', eli.cookie)).body.notifications.every((n: { id: string }) => n.id !== mine.id), true)
  })

  test('preferences are validated and respected', async () => {
    const defaults = await call('GET', '/notifications/preferences', dan.cookie)
    assert.equal(defaults.body.notifications.community, true)
    assert.equal(defaults.body.notifications.email, false)
    assert.equal(defaults.body.emailAvailable, false)
    assert.equal(defaults.body.reminder.enabled, false)
    assert.equal(defaults.body.nextReminder, null)

    assert.equal((await call('PUT', '/notifications/preferences', dan.cookie, { reminder: { time: '25:00' } })).status, 400)
    assert.equal((await call('PUT', '/notifications/preferences', dan.cookie, { reminder: { enabled: true, days: [] } })).status, 400)
    assert.equal((await call('PUT', '/notifications/preferences', dan.cookie, { notifications: { spam: true } })).status, 400)
    assert.equal((await call('PUT', '/notifications/preferences', dan.cookie, { timezone: 'Nowhere/Land' })).status, 400)

    const off = await call('PUT', '/notifications/preferences', dan.cookie, { notifications: { community: false, email: true } })
    assert.equal(off.body.notifications.community, false)
    const before = (await notes(dan)).length
    await call('POST', `/community/posts/${postId}/comments`, eli.cookie, { body: 'One more idea: use justify-self on the child item.' })
    assert.equal((await notes(dan)).length, before)
    const emailed = await NotificationModel.countDocuments({ user: dan._id, emailedAt: { $ne: null } })
    assert.equal(emailed, 0) // no SMTP: nothing is ever marked as emailed
  })
})

describe('reminders and weekly summaries', () => {
  let rem: M
  // Asia/Karachi is UTC+5 with no daylight saving. 2027-01-05 is a Tuesday.
  const at = (iso: string) => new Date(iso)

  before(async () => {
    rem = await member('rem@example.com', 'Rena Mir')
    await call('PUT', '/notifications/preferences', rem.cookie, { timezone: 'Asia/Karachi', reminder: { enabled: true, time: '19:00', days: [0, 1, 2, 3, 4, 5, 6] } })
    await call('PUT', '/learning/goals', rem.cookie, { dailyMinutes: 30 })
    // The account must exist before the weeks being summarised.
    await UserModel.updateOne({ _id: rem._id }, { $set: { createdAt: new Date('2026-12-01T00:00:00Z') } }, { timestamps: false })
  })

  test('the planned-time reminder appears shortly before the time, once', async () => {
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T13:30:00Z')), []) // 18:30 local
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T13:50:00Z')), ['reminder.planned']) // 18:50
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T13:55:00Z')), [])
    const [n] = await notes(rem, 'reminder.planned')
    assert.equal(n!.title, 'Learning time at 19:00')
  })

  test('the evening nudge comes once when the daily goal is still open', async () => {
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T15:30:00Z')), []) // 20:30, nudge is due at 21:00
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T16:05:00Z')), ['reminder.goal'])
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-05T16:30:00Z')), [])
  })

  test('no reminders once today’s goal is met', async () => {
    await LearningActivityModel.create({ user: rem._id, key: 'session:test-1', kind: 'session', date: '2027-01-06', at: at('2027-01-06T09:00:00Z'), label: 'Morning study', minutes: 30 })
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-06T13:50:00Z')), [])
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-06T16:30:00Z')), [])
  })

  test('a reminder long past its time is skipped, not sent late', async () => {
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-07T18:30:00Z')), []) // 23:30 local
  })

  test('reminders respect the chosen days and the preference switch', async () => {
    await call('PUT', '/notifications/preferences', rem.cookie, { reminder: { days: [0] } }) // Mondays only
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-08T13:50:00Z')), []) // a Friday
    await call('PUT', '/notifications/preferences', rem.cookie, { reminder: { days: [0, 1, 2, 3, 4, 5, 6] }, notifications: { reminders: false } })
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-09T13:50:00Z')), [])
    await call('PUT', '/notifications/preferences', rem.cookie, { notifications: { reminders: true } })
  })

  test('last week’s summary appears once, from real activity', async () => {
    const created = await runDueReminders(await doc(rem), at('2027-01-11T05:00:00Z')) // Monday 10:00 local
    assert.deepEqual(created, ['summary.weekly'])
    const [s] = await notes(rem, 'summary.weekly')
    assert.match(s!.message, /^Last week: 1 active day, 1 activity completed, 30 min studied\./)
    assert.deepEqual(await runDueReminders(await doc(rem), at('2027-01-12T05:00:00Z')), [])
  })

  test('the next reminder is reported in the learner’s zone', async () => {
    const prefs = await call('GET', '/notifications/preferences', rem.cookie)
    assert.equal(prefs.body.reminder.enabled, true)
    assert.equal(prefs.body.nextReminder.time, '19:00')
    assert.equal(prefs.body.nextReminder.timezone, 'Asia/Karachi')
  })

  test('the scheduled sweep needs the cron secret and never duplicates', async () => {
    assert.equal((await call('GET', '/jobs/reminders', null)).status, 404)
    assert.equal((await call('GET', '/jobs/reminders', null, undefined, { authorization: 'Bearer wrong-secret-value-0000000' })).status, 404)
    const ok = await call('GET', '/jobs/reminders', null, undefined, { authorization: 'Bearer test-cron-secret-value-123456' })
    assert.equal(ok.status, 200)
    assert.ok(ok.body.visited > 0)
    await sweepReminders(at('2027-01-05T13:50:00Z'))
    await sweepReminders(at('2027-01-05T13:50:00Z'))
    assert.equal(await NotificationModel.countDocuments({ user: rem._id, key: 'reminder:2027-01-05' }), 1)
  })
})

describe('accountability partners', () => {
  let gia: M, hal: M, ivy: M

  before(async () => {
    gia = await member('gia@example.com', 'Gia Moreno')
    hal = await member('hal@example.com', 'Hal Ngata')
    ivy = await member('ivy@example.com', 'Ivy Chen')
  })

  test('requests are validated: no self, no unknown members, no duplicates', async () => {
    assert.equal((await call('POST', '/partners/requests', gia.cookie, { memberId: gia.id })).status, 400)
    assert.equal((await call('POST', '/partners/requests', gia.cookie, { memberId: '64b7f0000000000000000000' })).status, 404)
    const r = await call('POST', '/partners/requests', gia.cookie, { memberId: hal.id, message: 'Want to keep each other going?' })
    assert.equal(r.status, 201)
    assert.equal(r.body.state, 'outgoing')
    assert.equal((await call('POST', '/partners/requests', gia.cookie, { memberId: hal.id })).status, 409)
    assert.equal((await call('POST', '/partners/requests', hal.cookie, { memberId: gia.id })).status, 409)
    assert.equal((await call('GET', `/partners/with/${gia.id}`, hal.cookie)).body.state, 'incoming')
    const n = await notes(hal, 'partner.request')
    assert.equal(n.length, 1)
  })

  test('before accepting, nobody sees anyone’s progress; only the recipient can accept', async () => {
    const list = await call('GET', '/partners', gia.cookie)
    assert.equal(list.body.active.length, 0)
    assert.equal(list.body.outgoing.length, 1)
    const id = list.body.outgoing[0].id
    assert.equal((await call('POST', `/partners/${id}/accept`, gia.cookie)).status, 404)
    assert.equal((await call('POST', `/partners/${id}/accept`, ivy.cookie)).status, 404)
    const accepted = await call('POST', `/partners/${id}/accept`, hal.cookie)
    assert.equal(accepted.status, 200)
    assert.equal(accepted.body.active.length, 1)
    assert.equal((await notes(gia, 'partner.accepted')).length, 1)
  })

  test('partners see a short progress summary, and only while it is shared', async () => {
    await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, hal.cookie)
    let list = await call('GET', '/partners', gia.cookie)
    const p = list.body.active[0]
    assert.equal(p.partner.name, 'Hal Ngata')
    assert.equal(p.progress.currentStreak, 1)
    assert.equal(p.progress.week.activities, 1)
    assert.deepEqual(Object.keys(p.progress).sort(), ['activeToday', 'currentStreak', 'lastActiveDate', 'longestStreak', 'week'])
    assert.ok(!JSON.stringify(list.body).includes('@example.com'))

    assert.equal((await call('PUT', `/partners/${p.id}/sharing`, hal.cookie, { share: false })).status, 200)
    list = await call('GET', '/partners', gia.cookie)
    assert.equal(list.body.active[0].progress, null)
    assert.equal(list.body.active[0].theyShare, false)
    assert.equal((await call('PUT', `/partners/${p.id}/sharing`, ivy.cookie, { share: true })).status, 404)
    await call('PUT', `/partners/${p.id}/sharing`, hal.cookie, { share: true })
  })

  test('encouragement: once a day, to a partner only', async () => {
    const id = (await call('GET', '/partners', gia.cookie)).body.active[0].id
    assert.equal((await call('POST', `/partners/${id}/encourage`, gia.cookie, { message: 'Nice work on that topic!' })).status, 200)
    assert.equal((await call('POST', `/partners/${id}/encourage`, gia.cookie, {})).status, 429)
    assert.equal((await call('POST', `/partners/${id}/encourage`, ivy.cookie, {})).status, 404)
    const [n] = await notes(hal, 'partner.encouragement')
    assert.equal(n!.message, 'Nice work on that topic!')
    assert.equal((await call('POST', `/partners/${id}/encourage`, hal.cookie, { message: 'x'.repeat(200) })).status, 400)
  })

  test('either partner can end it; progress is no longer visible', async () => {
    const id = (await call('GET', '/partners', hal.cookie)).body.active[0].id
    assert.equal((await call('DELETE', `/partners/${id}`, ivy.cookie)).status, 404)
    assert.equal((await call('DELETE', `/partners/${id}`, hal.cookie)).status, 200)
    assert.equal((await call('GET', '/partners', gia.cookie)).body.active.length, 0)
    assert.equal((await call('GET', `/partners/with/${hal.id}`, gia.cookie)).body.state, 'none')
  })

  test('a declined request cannot be repeated straight away; a withdrawn one can', async () => {
    let r = await call('POST', '/partners/requests', ivy.cookie, { memberId: gia.id })
    let id = (await call('GET', '/partners', gia.cookie)).body.incoming[0].id
    assert.equal((await call('POST', `/partners/${id}/decline`, gia.cookie)).status, 200)
    assert.equal((await call('POST', '/partners/requests', ivy.cookie, { memberId: gia.id })).status, 409)

    r = await call('POST', '/partners/requests', ivy.cookie, { memberId: hal.id })
    assert.equal(r.status, 201)
    id = (await call('GET', '/partners', ivy.cookie)).body.outgoing[0].id
    assert.equal((await call('DELETE', `/partners/${id}`, ivy.cookie)).status, 200)
    assert.equal((await call('POST', '/partners/requests', ivy.cookie, { memberId: hal.id })).status, 201)
  })
})

describe('dashboard', () => {
  test('the dashboard carries streak, goals, achievements, notifications and partners', async () => {
    const m = await member('dash@example.com', 'Dash Board')
    await call('PUT', `/progress/frontend-development/topics/${topics[0]}`, m.cookie)
    const d = await call('GET', `/dashboard?today=${today}`, m.cookie)
    assert.equal(d.status, 200)
    assert.equal(d.body.accountability.streak.current, 1)
    assert.equal(d.body.accountability.achievements[0].key, 'first-topic')
    assert.equal(d.body.accountability.partners.active, 0)
    assert.equal(d.body.notifications.unread, 1)
    assert.equal(d.body.notifications.recent[0].type, 'achievement')
    // Refreshing twice does not duplicate anything.
    await refreshLearning(await doc(m))
    assert.equal(await NotificationModel.countDocuments({ user: m._id }), 1)
  })
})
