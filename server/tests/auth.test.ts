/**
 * End-to-end API tests against a real MongoDB database (MONGODB_TEST_URI,
 * default mongodb://127.0.0.1:27017/cairn_test). The database is dropped
 * before and after the run.
 */
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
delete process.env.SMTP_HOST

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { PasswordResetModel } = await import('../src/modules/auth/passwordReset.model.js')
const { UserModel } = await import('../src/modules/users/user.model.js')

const ORIGIN = 'http://localhost:5173'
let baseUrl = ''
let server: ReturnType<ReturnType<typeof createApp>['listen']>

interface Result {
  status: number
  body: any
  cookie: string | null
  setCookie: string | null
}

async function call(method: string, path: string, options: { body?: unknown; cookie?: string | null; origin?: string } = {}) {
  const headers: Record<string, string> = { origin: options.origin ?? ORIGIN }
  if (options.cookie) headers.cookie = options.cookie
  let body: BodyInit | undefined
  if (options.body instanceof FormData) body = options.body
  else if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const res = await fetch(`${baseUrl}${path}`, { method, headers, body })
  const setCookie = res.headers.get('set-cookie')
  const text = await res.text()
  return {
    status: res.status,
    body: text ? JSON.parse(text) : null,
    setCookie,
    cookie: setCookie ? setCookie.split(';')[0] : null,
  } satisfies Result
}

const account = { fullName: 'Amara Okafor', email: 'Amara@Example.com', password: 'trail-head-42' }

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

describe('registration', () => {
  test('rejects invalid input with field messages', async () => {
    const res = await call('POST', '/auth/register', {
      body: { fullName: 'A', email: 'not-an-email', password: 'short', confirmPassword: 'other' },
    })
    assert.equal(res.status, 400)
    assert.equal(res.body.error.code, 'VALIDATION_ERROR')
    assert.ok(res.body.error.fieldErrors.fullName)
    assert.ok(res.body.error.fieldErrors.email)
    assert.ok(res.body.error.fieldErrors.password)
  })

  test('requires a letter and a number, and matching confirmation', async () => {
    const letters = await call('POST', '/auth/register', {
      body: { ...account, password: 'onlyletters', confirmPassword: 'onlyletters' },
    })
    assert.equal(letters.body.error.fieldErrors.password, 'Include at least one number.')

    const mismatch = await call('POST', '/auth/register', {
      body: { ...account, confirmPassword: 'different-42' },
    })
    assert.equal(mismatch.body.error.fieldErrors.confirmPassword, 'Passwords do not match.')
  })

  test('rejects an unknown career path', async () => {
    const res = await call('POST', '/auth/register', {
      body: { ...account, confirmPassword: account.password, careerPath: 'astronaut' },
    })
    assert.equal(res.status, 400)
    assert.ok(res.body.error.fieldErrors.careerPath)
  })

  test('creates the account, hashes the password and starts a session', async () => {
    const res = await call('POST', '/auth/register', {
      body: { ...account, confirmPassword: account.password, careerPath: 'data-science' },
    })
    assert.equal(res.status, 201)
    assert.equal(res.body.user.email, 'amara@example.com')
    assert.equal(res.body.user.profile.fullName, 'Amara Okafor')
    assert.equal(res.body.user.profile.careerPath, 'data-science')
    assert.equal(res.body.user.passwordHash, undefined)

    assert.match(res.setCookie ?? '', /HttpOnly/i)
    assert.match(res.setCookie ?? '', /SameSite=Lax/i)

    const stored = await UserModel.findOne({ email: 'amara@example.com' }).select('+passwordHash').lean()
    assert.ok(stored?.passwordHash.startsWith('$2b$12$'))

    const me = await call('GET', '/auth/me', { cookie: res.cookie })
    assert.equal(me.status, 200)
    assert.equal(me.body.user.email, 'amara@example.com')
  })

  test('detects a duplicate email regardless of case', async () => {
    const res = await call('POST', '/auth/register', {
      body: { ...account, email: 'AMARA@example.com', confirmPassword: account.password },
    })
    assert.equal(res.status, 409)
    assert.ok(res.body.error.fieldErrors.email)
  })
})

describe('sign in and sign out', () => {
  test('gives the same message for a wrong password and an unknown email', async () => {
    const wrong = await call('POST', '/auth/login', { body: { email: account.email, password: 'wrong-pass-1' } })
    const unknown = await call('POST', '/auth/login', { body: { email: 'nobody@example.com', password: 'whatever-1' } })
    assert.equal(wrong.status, 401)
    assert.equal(unknown.status, 401)
    assert.equal(wrong.body.error.message, 'Email or password is incorrect.')
    assert.equal(unknown.body.error.message, wrong.body.error.message)
    assert.equal(wrong.setCookie, null)
  })

  test('validates the login form', async () => {
    const res = await call('POST', '/auth/login', { body: { email: '', password: '' } })
    assert.equal(res.status, 400)
    assert.ok(res.body.error.fieldErrors.email)
    assert.ok(res.body.error.fieldErrors.password)
  })

  test('logout revokes the session on the server, not just the cookie', async () => {
    const login = await call('POST', '/auth/login', { body: { email: account.email, password: account.password } })
    assert.equal(login.status, 200)

    const logout = await call('POST', '/auth/logout', { cookie: login.cookie })
    assert.equal(logout.status, 204)
    assert.match(logout.setCookie ?? '', /Expires=Thu, 01 Jan 1970/)

    // Replaying the old, still-signed token must fail.
    const me = await call('GET', '/auth/me', { cookie: login.cookie })
    assert.equal(me.status, 401)
  })

  test('rejects a tampered token', async () => {
    const login = await call('POST', '/auth/login', { body: { email: account.email, password: account.password } })
    const tampered = `${login.cookie}x`
    const me = await call('GET', '/auth/me', { cookie: tampered })
    assert.equal(me.status, 401)
  })
})

describe('protected routes', () => {
  test('refuse requests without a session', async () => {
    assert.equal((await call('GET', '/auth/me')).status, 401)
    assert.equal((await call('GET', '/profile/me')).status, 401)
    assert.equal((await call('PATCH', '/profile/me', { body: { bio: 'x' } })).status, 401)
    assert.equal((await call('POST', '/auth/change-password', { body: {} })).status, 401)
  })

  test('refuse state-changing requests from another origin', async () => {
    const res = await call('POST', '/auth/login', {
      body: { email: account.email, password: account.password },
      origin: 'https://evil.example',
    })
    assert.equal(res.status, 403)
  })
})

describe('profile', () => {
  let cookie: string | null = null

  before(async () => {
    cookie = (await call('POST', '/auth/login', { body: { email: account.email, password: account.password } })).cookie
  })

  test('updates the signed-in user’s own profile and normalises links', async () => {
    const res = await call('PATCH', '/profile/me', {
      cookie,
      body: {
        fullName: '  Amara N. Okafor ',
        bio: 'Former lab technician learning data science.',
        experienceLevel: 'beginner',
        interests: ['data-ai', 'software', 'data-ai'],
        careerGoals: 'Land a junior data analyst role within a year.',
        careerPath: 'data-science',
        skills: ['Python', 'SQL', 'python'],
        githubUrl: 'github.com/amara-o',
        linkedinUrl: 'https://www.linkedin.com/in/amara-okafor/',
      },
    })
    assert.equal(res.status, 200)
    const { profile } = res.body.user
    assert.equal(profile.fullName, 'Amara N. Okafor')
    assert.deepEqual(profile.interests, ['data-ai', 'software'])
    assert.deepEqual(profile.skills, ['Python', 'SQL'])
    assert.equal(profile.githubUrl, 'https://github.com/amara-o')
    assert.equal(profile.linkedinUrl, 'https://www.linkedin.com/in/amara-okafor')

    const reread = await call('GET', '/profile/me', { cookie })
    assert.equal(reread.body.user.profile.experienceLevel, 'beginner')
  })

  test('clears optional values with empty strings', async () => {
    const res = await call('PATCH', '/profile/me', { cookie, body: { githubUrl: '', careerPath: '' } })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.profile.githubUrl, null)
    assert.equal(res.body.user.profile.careerPath, null)
  })

  test('rejects unsafe links, unknown values and fields it does not own', async () => {
    const js = await call('PATCH', '/profile/me', { cookie, body: { githubUrl: 'javascript:alert(1)' } })
    assert.equal(js.status, 400)
    const otherSite = await call('PATCH', '/profile/me', { cookie, body: { linkedinUrl: 'https://evil.example/in/me' } })
    assert.equal(otherSite.status, 400)
    const level = await call('PATCH', '/profile/me', { cookie, body: { experienceLevel: 'wizard' } })
    assert.equal(level.status, 400)
    // Role, email and other account fields cannot be changed through the profile.
    const role = await call('PATCH', '/profile/me', { cookie, body: { role: 'admin' } })
    assert.equal(role.status, 400)
    const stored = await UserModel.findOne({ email: 'amara@example.com' }).lean()
    assert.equal(stored?.role, 'learner')
  })

  test('uploads, serves and removes a profile picture', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    )
    const form = new FormData()
    form.append('avatar', new Blob([png], { type: 'image/png' }), 'me.png')
    const upload = await call('PUT', '/profile/me/avatar', { cookie, body: form })
    assert.equal(upload.status, 200)
    const url: string = upload.body.user.profile.avatarUrl
    assert.match(url, /^\/api\/avatars\/[a-f0-9]{24}$/)

    const file = await fetch(`${baseUrl.replace(/\/api$/, '')}${url}`)
    assert.equal(file.status, 200)
    assert.equal(file.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(file.headers.get('content-type'), 'image/png')
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), png)

    const removed = await call('DELETE', '/profile/me/avatar', { cookie })
    assert.equal(removed.body.user.profile.avatarUrl, null)
    assert.equal((await fetch(`${baseUrl.replace(/\/api$/, '')}${url}`)).status, 404)
  })

  test('refuses files that are not images, whatever their declared type', async () => {
    const form = new FormData()
    form.append('avatar', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'fake.png')
    const res = await call('PUT', '/profile/me/avatar', { cookie, body: form })
    assert.equal(res.status, 400)
    assert.equal(res.body.error.code, 'UNSUPPORTED_IMAGE')
  })
})

describe('change password', () => {
  test('requires the current password and keeps only this session', async () => {
    const current = (await call('POST', '/auth/login', { body: { email: account.email, password: account.password } }))
      .cookie
    const other = (await call('POST', '/auth/login', { body: { email: account.email, password: account.password } }))
      .cookie

    const wrong = await call('POST', '/auth/change-password', {
      cookie: current,
      body: { currentPassword: 'not-it-1', newPassword: 'new-trail-77', confirmPassword: 'new-trail-77' },
    })
    assert.equal(wrong.status, 400)
    assert.ok(wrong.body.error.fieldErrors.currentPassword)

    const same = await call('POST', '/auth/change-password', {
      cookie: current,
      body: { currentPassword: account.password, newPassword: account.password, confirmPassword: account.password },
    })
    assert.equal(same.status, 400)

    const ok = await call('POST', '/auth/change-password', {
      cookie: current,
      body: { currentPassword: account.password, newPassword: 'new-trail-77', confirmPassword: 'new-trail-77' },
    })
    assert.equal(ok.status, 200)

    assert.equal((await call('GET', '/auth/me', { cookie: current })).status, 200)
    assert.equal((await call('GET', '/auth/me', { cookie: other })).status, 401)

    const oldPassword = await call('POST', '/auth/login', { body: { email: account.email, password: account.password } })
    assert.equal(oldPassword.status, 401)
    account.password = 'new-trail-77'
  })
})

describe('password reset', () => {
  test('answers the same way for known and unknown emails', async () => {
    const known = await call('POST', '/auth/forgot-password', { body: { email: account.email } })
    const unknown = await call('POST', '/auth/forgot-password', { body: { email: 'ghost@example.com' } })
    assert.equal(known.status, 200)
    assert.deepEqual(known.body, unknown.body)
    assert.equal(known.body.emailDelivery, 'disabled')

    const user = await UserModel.findOne({ email: 'amara@example.com' })
    const stored = await PasswordResetModel.find({ user: user?._id }).lean()
    assert.equal(stored.length, 1)
    assert.match(stored[0].tokenHash, /^[a-f0-9]{64}$/)
  })

  test('resets with a valid token once, then signs out every session', async () => {
    const session = (await call('POST', '/auth/login', { body: { email: account.email, password: account.password } }))
      .cookie
    const user = await UserModel.findOne({ email: 'amara@example.com' })
    const token = randomBytes(32).toString('hex')
    await PasswordResetModel.deleteMany({ user: user?._id })
    await PasswordResetModel.create({
      user: user?._id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    })

    const weak = await call('POST', '/auth/reset-password', {
      body: { token, password: 'weak', confirmPassword: 'weak' },
    })
    assert.equal(weak.status, 400)

    const ok = await call('POST', '/auth/reset-password', {
      body: { token, password: 'fresh-start-9', confirmPassword: 'fresh-start-9' },
    })
    assert.equal(ok.status, 200)

    const reused = await call('POST', '/auth/reset-password', {
      body: { token, password: 'again-start-9', confirmPassword: 'again-start-9' },
    })
    assert.equal(reused.status, 400)
    assert.equal(reused.body.error.code, 'RESET_TOKEN_INVALID')

    assert.equal((await call('GET', '/auth/me', { cookie: session })).status, 401)
    const login = await call('POST', '/auth/login', { body: { email: account.email, password: 'fresh-start-9' } })
    assert.equal(login.status, 200)
  })

  test('rejects an expired token', async () => {
    const user = await UserModel.findOne({ email: 'amara@example.com' })
    const token = randomBytes(32).toString('hex')
    await PasswordResetModel.create({
      user: user?._id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() - 1000),
    })
    const res = await call('POST', '/auth/reset-password', {
      body: { token, password: 'late-start-9', confirmPassword: 'late-start-9' },
    })
    assert.equal(res.status, 400)
  })
})

describe('rate limiting', () => {
  test('locks out repeated failed sign-ins', async () => {
    let last = 0
    for (let i = 0; i < 11; i++) {
      last = (await call('POST', '/auth/login', { body: { email: 'brute@example.com', password: `guess-${i}` } })).status
    }
    assert.equal(last, 429)
  })
})
