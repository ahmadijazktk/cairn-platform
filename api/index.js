/**
 * Vercel entry point: the whole CAIRN API runs as one serverless function,
 * served under /api on the same domain as the site (see vercel.json), so the
 * session cookie stays first-party. Uses the compiled server in server/dist.
 */
import { createApp } from '../server/dist/app.js'
import { connectDatabase } from '../server/dist/config/db.js'

const app = createApp()
let ready = null

export default async function handler(req, res) {
  // Reuse one MongoDB connection for as long as this instance stays warm.
  ready ??= connectDatabase(undefined, { syncIndexes: false }).catch((error) => {
    ready = null
    throw error
  })
  try {
    await ready
  } catch {
    res.statusCode = 503
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: { code: 'DATABASE_UNAVAILABLE', message: 'The CAIRN server can’t reach its database right now. Please try again shortly.' } }))
    return
  }
  return app(req, res)
}
