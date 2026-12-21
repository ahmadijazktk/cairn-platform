/**
 * Image attachments in the community, against a real MongoDB and a local
 * stand-in for Cloudinary's upload API. The stand-in checks request
 * signatures exactly as Cloudinary does, and keeps uploaded files in memory,
 * so tests can see what was stored and what was deleted. It only exists here.
 */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = process.env.MONGODB_IMAGES_TEST_URI ?? 'mongodb://127.0.0.1:27017/cairn_test_community_images'
process.env.JWT_SECRET ??= randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const { default: mongoose } = await import('mongoose')
const { syncCatalog } = await import('../src/modules/careers/catalog.sync.js')
const { UserModel } = await import('../src/modules/users/user.model.js')
const { CommunityImageModel, safeName } = await import('../src/modules/community/images.js')
const { CommunityPostModel } = await import('../src/modules/community/community.models.js')
const { sign } = await import('../src/lib/imageStorage.js')
const { default: bcrypt } = await import('bcrypt')

/* ---------- Stand-in Cloudinary ---------- */

const CLOUD = 'cairn-test'
const KEY = '123456789012345'
const SECRET = randomBytes(16).toString('hex')
const stored = new Map<string, { bytes: Buffer; type: string }>()
let mode: 'ok' | 'upload-down' | 'destroy-down' = 'ok'
let storage: Server
let storageUrl = ''

function verify(fields: Record<string, string>) {
  const { signature, api_key, file: _file, ...params } = fields
  return api_key === KEY && signature === sign(params, SECRET)
}

async function startStorage() {
  storage = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    const url = req.url ?? ''
    if (req.method === 'GET' && url.startsWith(`/${CLOUD}/image/upload/`)) {
      const id = url.replace(/^.*\/v1\//, '').replace(/\.\w+$/, '')
      const file = stored.get(id)
      if (!file) return send(404, {})
      res.writeHead(200, { 'content-type': file.type })
      return res.end(file.bytes)
    }
    const form = await new Response(Buffer.concat(chunks), { headers: { 'content-type': String(req.headers['content-type']) } }).formData()
    const fields: Record<string, string> = {}
    for (const [k, v] of form.entries()) if (typeof v === 'string') fields[k] = v
    if (!verify(fields)) return send(401, { error: { message: 'Invalid Signature' } })
    if (url === `/v1_1/${CLOUD}/image/upload`) {
      if (mode === 'upload-down') return send(500, { error: { message: 'down' } })
      const file = form.get('file') as Blob
      const bytes = Buffer.from(await file.arrayBuffer())
      assert.equal(fields.transformation, 'c_limit,w_4096,h_4096', 'stored copy is re-encoded')
      const id = `${fields.folder}/${fields.public_id}`
      const format = file.type.split('/')[1]!.replace('jpeg', 'jpg')
      stored.set(id, { bytes, type: file.type })
      return send(200, { public_id: id, secure_url: `${storageUrl}/${CLOUD}/image/upload/v1/${id}.${format}`, width: 1, height: 1, format, bytes: bytes.length })
    }
    if (url === `/v1_1/${CLOUD}/image/destroy`) {
      if (mode === 'destroy-down') return send(500, { error: { message: 'down' } })
      return send(200, { result: stored.delete(fields.public_id!) ? 'ok' : 'not found' })
    }
    send(404, {})
  })
  storage.listen(0)
  await new Promise((r) => storage.once('listening', r))
  storageUrl = `http://127.0.0.1:${(storage.address() as AddressInfo).port}`
}

function useStorage(on: boolean) {
  for (const k of Object.keys(process.env)) if (k.startsWith('CLOUDINARY_')) delete process.env[k]
  mode = 'ok'
  if (on) Object.assign(process.env, { CLOUDINARY_URL: `cloudinary://${KEY}:${SECRET}@${CLOUD}`, CLOUDINARY_API_BASE: storageUrl })
}

/* ---------- Files ---------- */

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(200)])
const EXE = Buffer.concat([Buffer.from('MZ'), randomBytes(200)])
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')

/* ---------- App helpers ---------- */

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
async function upload(cookie: string | null, bytes: Buffer, name = 'screenshot.png', type = 'image/png') {
  const form = new FormData()
  form.set('image', new Blob([new Uint8Array(bytes)], { type }), name)
  const headers: Record<string, string> = { origin: 'http://localhost:5173' }
  if (cookie) headers.cookie = cookie
  const res = await fetch(`${baseUrl}/community/images`, { method: 'POST', headers, body: form })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}
let hash = ''
async function member(name: string, role = 'learner') {
  hash ||= await bcrypt.hash(PASSWORD, 4)
  const email = `${name.toLowerCase()}-${randomBytes(3).toString('hex')}@example.com`
  const user = await UserModel.create({ email, passwordHash: hash, role, profile: { fullName: name } })
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST', headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })
  return { cookie: res.headers.get('set-cookie')!.split(';')[0]!, id: user._id }
}
const post = (images: string[], extra: Record<string, unknown> = {}) => ({
  type: 'question',
  title: `Why does my layout break ${randomBytes(3).toString('hex')}?`,
  body: 'The sidebar overlaps the content at narrow widths. Screenshot attached.',
  images,
  ...extra,
})

let ana: Awaited<ReturnType<typeof member>>
let ben: Awaited<ReturnType<typeof member>>
let mod: Awaited<ReturnType<typeof member>>

before(async () => {
  await startStorage()
  await connectDatabase()
  await mongoose.connection.dropDatabase()
  await mongoose.syncIndexes()
  await syncCatalog()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  mod = await member('Mia', 'admin')
})

// Fresh members for every test keep the per-member post and upload limits out of the way.
beforeEach(async () => {
  ana = await member('Ana')
  ben = await member('Ben')
})

after(async () => {
  server.close()
  storage.close()
  await mongoose.connection.dropDatabase()
  await disconnectDatabase()
})

describe('without image storage', () => {
  test('uploads are reported unavailable, and text posts still work', async () => {
    useStorage(false)
    const status = await call('GET', '/community/images/status', ana.cookie)
    assert.equal(status.body.available, false)
    assert.equal((await upload(ana.cookie, PNG)).status, 503)
    const created = await call('POST', '/community/posts', ana.cookie, post([]))
    assert.equal(created.status, 201)
    assert.deepEqual(created.body.post.images, [])
  })
})

describe('uploading', () => {
  test('signed-out uploads are refused', async () => {
    useStorage(true)
    assert.equal((await upload(null, PNG)).status, 401)
    assert.equal((await call('GET', '/community/images/status', null)).status, 401)
  })

  test('PNG, JPEG and GIF are stored with metadata; display URLs are resized copies', async () => {
    useStorage(true)
    const status = await call('GET', '/community/images/status', ana.cookie)
    assert.deepEqual([status.body.available, status.body.maxBytes, status.body.maxPerPost, status.body.maxPerComment], [true, 4 * 1024 * 1024, 6, 4])
    for (const [bytes, name, type] of [[PNG, 'Screen Shot 2026.png', 'image/png'], [JPG, 'photo.jpg', 'image/jpeg'], [GIF, 'demo.gif', 'image/gif']] as const) {
      const r = await upload(ana.cookie, bytes, name, type)
      assert.equal(r.status, 201, JSON.stringify(r.body))
      assert.equal(r.body.image.mimeType, type)
      assert.equal(r.body.image.size, bytes.length)
      assert.match(r.body.image.url, /\/upload\/c_limit,w_1600,h_1600,f_auto,q_auto\//)
      assert.match(r.body.image.thumbUrl, /w_720/)
      const record = await CommunityImageModel.findById(r.body.image.id).lean()
      assert.equal(record!.attachedTo, null)
      assert.match(record!.publicId, /^cairn\/community\/[a-f0-9]{24}$/, 'random name, no user id or filename in it')
      assert.ok(stored.has(record!.publicId))
    }
  })

  test('the browser’s claimed type is ignored: non-images are rejected before storage', async () => {
    useStorage(true)
    const before = stored.size
    for (const [bytes, name, type] of [[EXE, 'virus.png', 'image/png'], [SVG, 'icon.svg', 'image/svg+xml'], [Buffer.from('<html><script>x</script></html>'), 'page.jpg', 'image/jpeg'], [Buffer.alloc(0), 'empty.png', 'image/png']] as const) {
      const r = await upload(ana.cookie, bytes, name, type)
      assert.equal(r.status, 400, name)
      assert.equal(r.body.error.code, 'UNSUPPORTED_IMAGE', name)
    }
    assert.equal(stored.size, before)
  })

  test('files over 4 MB are refused with a clear message', async () => {
    useStorage(true)
    const big = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])
    const r = await upload(ana.cookie, big)
    assert.equal(r.status, 413)
    assert.equal(r.body.error.message, 'Choose an image smaller than 4 MB.')
  })

  test('storage failure: an error, and nothing recorded', async () => {
    useStorage(true)
    mode = 'upload-down'
    const count = await CommunityImageModel.countDocuments()
    const r = await upload(ana.cookie, PNG)
    assert.equal(r.status, 502)
    assert.equal(await CommunityImageModel.countDocuments(), count)
  })

  test('filenames are kept only in a safe form', () => {
    assert.equal(safeName('../../etc/passwd'), 'passwd')
    assert.equal(safeName('<img src=x onerror=alert(1)>.png'), '_img src_x onerror_alert(1)_.png')
    assert.equal(safeName('C:\\Users\\me\\shot.png').endsWith('shot.png'), true)
  })
})

describe('posts with images', () => {
  test('a post carries its images in order; the uploads become attached', async () => {
    useStorage(true)
    const a = (await upload(ana.cookie, PNG)).body.image.id
    const b = (await upload(ana.cookie, JPG, 'b.jpg', 'image/jpeg')).body.image.id
    const created = await call('POST', '/community/posts', ana.cookie, post([b, a]))
    assert.equal(created.status, 201, JSON.stringify(created.body))
    assert.deepEqual(created.body.post.images.map((i: { id: string }) => i.id), [b, a])
    const doc = await CommunityPostModel.findById(created.body.post.id).lean()
    assert.equal(doc!.images.length, 2)
    assert.ok(doc!.images[0]!.publicId && doc!.images[0]!.mimeType === 'image/jpeg' && doc!.images[0]!.uploadedAt)
    for (const id of [a, b]) assert.equal(String((await CommunityImageModel.findById(id).lean())!.attachedTo!.id), created.body.post.id)
    // The feed shows them too.
    const feed = await call('GET', '/community/posts', ben.cookie)
    assert.equal(feed.body.posts.find((p: { id: string }) => p.id === created.body.post.id).images.length, 2)
  })

  test('images are the author’s own, used once, and limited in number', async () => {
    useStorage(true)
    const mine = (await upload(ana.cookie, PNG)).body.image.id
    const stolen = await call('POST', '/community/posts', ben.cookie, post([mine]))
    assert.equal(stolen.status, 400, 'another member cannot attach it')
    assert.equal((await call('DELETE', `/community/images/${mine}`, ben.cookie)).status, 404, 'or delete it')
    const first = await call('POST', '/community/posts', ana.cookie, post([mine]))
    assert.equal(first.status, 201)
    assert.equal((await call('POST', '/community/posts', ana.cookie, post([mine]))).status, 400, 'already on a post')
    assert.equal((await call('DELETE', `/community/images/${mine}`, ana.cookie)).status, 409, 'attached: edit the post instead')
    const seven = await call('POST', '/community/posts', ana.cookie, post(Array.from({ length: 7 }, () => mine)))
    assert.equal(seven.status, 400)
    assert.equal((await call('POST', '/community/posts', ana.cookie, post(['not-an-id']))).status, 400)
  })

  test('editing a post can add, reorder and remove images; removed files are deleted', async () => {
    useStorage(true)
    const a = (await upload(ana.cookie, PNG)).body.image.id
    const b = (await upload(ana.cookie, PNG)).body.image.id
    const p = (await call('POST', '/community/posts', ana.cookie, post([a, b]))).body.post
    const c = (await upload(ana.cookie, GIF, 'c.gif', 'image/gif')).body.image.id
    const aId = (await CommunityImageModel.findById(a).lean())!.publicId
    const edited = await call('PUT', `/community/posts/${p.id}`, ana.cookie, { ...post([c, b]), title: p.title })
    assert.equal(edited.status, 200, JSON.stringify(edited.body))
    assert.deepEqual(edited.body.post.images.map((i: { id: string }) => i.id), [c, b])
    assert.equal(stored.has(aId), false, 'the removed image is gone from storage')
    assert.equal(await CommunityImageModel.exists({ _id: a }), null)
  })

  test('removing an upload before publishing deletes it', async () => {
    useStorage(true)
    const id = (await upload(ana.cookie, PNG)).body.image.id
    const publicId = (await CommunityImageModel.findById(id).lean())!.publicId
    assert.equal((await call('DELETE', `/community/images/${id}`, ana.cookie)).status, 204)
    assert.equal(stored.has(publicId), false)
    assert.equal(await CommunityImageModel.exists({ _id: id }), null)
  })

  test('deleting a post deletes its images and its replies’ images', async () => {
    useStorage(true)
    const a = (await upload(ana.cookie, PNG)).body.image.id
    const p = (await call('POST', '/community/posts', ana.cookie, post([a]))).body.post
    const r = (await upload(ben.cookie, PNG)).body.image.id
    assert.equal((await call('POST', `/community/posts/${p.id}/comments`, ben.cookie, { body: 'Same here', images: [r] })).status, 201)
    const ids = (await CommunityImageModel.find({ _id: { $in: [a, r] } }).lean()).map((i) => i.publicId)
    assert.equal((await call('DELETE', `/community/posts/${p.id}`, ana.cookie)).status, 204)
    for (const publicId of ids) assert.equal(stored.has(publicId), false)
    assert.equal(await CommunityImageModel.countDocuments({ _id: { $in: [a, r] } }), 0)
  })
})

describe('replies with images', () => {
  test('a comment and a reply can carry images, even without text', async () => {
    useStorage(true)
    const p = (await call('POST', '/community/posts', ana.cookie, post([]))).body.post
    const shot = (await upload(ben.cookie, PNG)).body.image.id
    const c = await call('POST', `/community/posts/${p.id}/comments`, ben.cookie, { images: [shot] })
    assert.equal(c.status, 201, JSON.stringify(c.body))
    const comment = c.body.comments[0]
    assert.equal(comment.body, '')
    assert.equal(comment.images.length, 1)
    const fix = (await upload(ana.cookie, JPG, 'fix.jpg', 'image/jpeg')).body.image.id
    const reply = await call('POST', `/community/posts/${p.id}/comments`, ana.cookie, { body: 'Fixed it like this', images: [fix], parentId: comment.id })
    assert.equal(reply.status, 201)
    assert.equal(reply.body.comments[0].replies[0].images[0].id, fix)
    assert.equal((await call('POST', `/community/posts/${p.id}/comments`, ana.cookie, { body: '' })).status, 400, 'neither text nor images')
    const many = await Promise.all(Array.from({ length: 5 }, async () => (await upload(ben.cookie, PNG)).body.image.id))
    assert.equal((await call('POST', `/community/posts/${p.id}/comments`, ben.cookie, { body: 'Lots', images: many })).status, 400, 'over four')
    for (const id of many) await call('DELETE', `/community/images/${id}`, ben.cookie)
  })

  test('editing a reply changes its images; deleting it removes them', async () => {
    useStorage(true)
    const p = (await call('POST', '/community/posts', ana.cookie, post([]))).body.post
    const one = (await upload(ben.cookie, PNG)).body.image.id
    const comment = (await call('POST', `/community/posts/${p.id}/comments`, ben.cookie, { body: 'Look at this', images: [one] })).body.comments[0]
    const two = (await upload(ben.cookie, PNG)).body.image.id
    const onePid = (await CommunityImageModel.findById(one).lean())!.publicId
    const edited = await call('PATCH', `/community/comments/${comment.id}`, ben.cookie, { body: 'Better screenshot', images: [two] })
    assert.equal(edited.status, 200)
    assert.equal(edited.body.comments[0].images[0].id, two)
    assert.equal(stored.has(onePid), false)
    assert.equal((await call('PATCH', `/community/comments/${comment.id}`, ana.cookie, { body: 'Not my reply', images: [] })).status, 403, 'only the author')
    const twoPid = (await CommunityImageModel.findById(two).lean())!.publicId
    await call('DELETE', `/community/comments/${comment.id}`, ben.cookie)
    assert.equal(stored.has(twoPid), false)
  })

  test('moderation hides images along with the text; restoring brings them back', async () => {
    useStorage(true)
    const p = (await call('POST', '/community/posts', ana.cookie, post([]))).body.post
    const img = (await upload(ben.cookie, PNG)).body.image.id
    const comment = (await call('POST', `/community/posts/${p.id}/comments`, ben.cookie, { body: 'Off-topic picture', images: [img] })).body.comments[0]
    assert.equal((await call('POST', '/community/reports', ana.cookie, { targetType: 'comment', targetId: comment.id, reason: 'off-topic', details: '' })).status, 201)
    const queue = await call('GET', '/admin/community/reports?status=open', mod.cookie)
    assert.equal(queue.body.items.find((i: { targetId: string }) => i.targetId === comment.id).images[0].id, img, 'moderators see the image')
    assert.equal((await call('POST', '/admin/community/moderate', mod.cookie, { targetType: 'comment', targetId: comment.id, action: 'hide' })).status, 200)
    const seen = await call('GET', `/community/posts/${p.id}/comments`, ana.cookie)
    assert.deepEqual(seen.body.comments[0].images, [])
    assert.equal((await call('GET', `/community/posts/${p.id}/comments`, ben.cookie)).body.comments[0].images.length, 1, 'the author still sees it')
    await call('POST', '/admin/community/moderate', mod.cookie, { targetType: 'comment', targetId: comment.id, action: 'restore' })
    assert.equal((await call('GET', `/community/posts/${p.id}/comments`, ana.cookie)).body.comments[0].images.length, 1)
  })
})

describe('cleanup', () => {
  test('uploads abandoned for a day are deleted; a failed deletion is retried', async () => {
    useStorage(true)
    const id = (await upload(ana.cookie, PNG)).body.image.id
    const publicId = (await CommunityImageModel.findById(id).lean())!.publicId
    await CommunityImageModel.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { createdAt: new Date(Date.now() - 25 * 3600 * 1000) } })
    mode = 'destroy-down'
    await upload(ana.cookie, PNG)
    assert.ok(stored.has(publicId), 'storage was down: kept for later')
    mode = 'ok'
    await upload(ana.cookie, PNG)
    assert.equal(stored.has(publicId), false)
    assert.equal(await CommunityImageModel.exists({ _id: id }), null)
  })

  test('existing posts without the images field still load', async () => {
    const p = (await call('POST', '/community/posts', ana.cookie, post([]))).body.post
    await CommunityPostModel.collection.updateOne({ _id: new mongoose.Types.ObjectId(p.id) }, { $unset: { images: '' } })
    const r = await call('GET', `/community/posts/${p.id}`, ben.cookie)
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.post.images, [])
  })

  test('deleting an account deletes every image the member uploaded', async () => {
    useStorage(true)
    const leaver = await member('Leaver')
    const p = (await call('POST', '/community/posts', ana.cookie, post([]))).body.post
    const a = (await upload(leaver.cookie, PNG)).body.image.id
    const b = (await upload(leaver.cookie, PNG)).body.image.id
    await call('POST', `/community/posts/${p.id}/comments`, leaver.cookie, { body: 'My screenshot', images: [a] })
    const ids = (await CommunityImageModel.find({ user: leaver.id }).lean()).map((i) => i.publicId)
    assert.equal(ids.length, 2)
    const res = await call('POST', '/account/delete', leaver.cookie, { password: PASSWORD, confirm: 'DELETE' })
    assert.ok(res.status === 200 || res.status === 204)
    for (const publicId of ids) assert.equal(stored.has(publicId), false)
    assert.equal(await CommunityImageModel.countDocuments({ user: leaver.id }), 0)
    assert.equal(b.length, 24)
  })
})
