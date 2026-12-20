/**
 * Checks whether an external learning link currently works. Used by admins
 * (POST /api/admin/resources/:slug/verify) and by `npm run verify:links`.
 *
 * The result is a snapshot: a link that worked when checked can break later,
 * so the UI shows the date of the check, never a promise that it works now.
 *
 * Admin-entered URLs are fetched by the server, so every hop is checked
 * against private and internal addresses to avoid server-side request forgery.
 */
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export const linkStatuses = ['unchecked', 'ok', 'redirected', 'blocked', 'broken', 'error'] as const
export type LinkStatus = (typeof linkStatuses)[number]

export interface LinkCheckResult {
  status: Exclude<LinkStatus, 'unchecked'>
  httpStatus: number | null
  finalUrl: string | null
  note: string | null
  checkedAt: Date
}

const TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 6
const USER_AGENT = 'Mozilla/5.0 (compatible; CAIRN-LinkCheck/1.0)'

function isPrivateAddress(address: string) {
  if (isIP(address) === 6) {
    const a = address.toLowerCase()
    if (a.startsWith('::ffff:')) return isPrivateAddress(a.slice(7))
    return a === '::1' || a === '::' || a.startsWith('fc') || a.startsWith('fd') || a.startsWith('fe80')
  }
  const [a, b] = address.split('.').map(Number)
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  )
}

/** Refuses non-https URLs and hosts that resolve to private or internal addresses. */
export async function assertPublicHttpsUrl(raw: string) {
  const url = new URL(raw)
  if (url.protocol !== 'https:') throw new Error('Only https links can be checked.')
  if (url.username || url.password) throw new Error('Links with credentials are not allowed.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local'))
    throw new Error('Internal hosts cannot be checked.')
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address)))
    throw new Error('The link points to a private network address.')
  return url
}

async function request(url: URL, method: 'HEAD' | 'GET') {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      method,
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    })
    // Never download bodies: the status line is all we need.
    await response.body?.cancel().catch(() => {})
    return response
  } finally {
    clearTimeout(timer)
  }
}

const sameDestination = (a: URL, b: URL) =>
  a.hostname.replace(/^www\./, '') === b.hostname.replace(/^www\./, '') &&
  a.pathname.replace(/\/$/, '') === b.pathname.replace(/\/$/, '')

export async function checkLink(raw: string): Promise<LinkCheckResult> {
  const checkedAt = new Date()
  let current: URL
  try {
    current = await assertPublicHttpsUrl(raw)
  } catch (error) {
    return { status: 'error', httpStatus: null, finalUrl: null, note: (error as Error).message, checkedAt }
  }
  const start = current

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      let response = await request(current, 'HEAD')
      // Some servers reject HEAD; ask again with GET before judging.
      if ([400, 403, 404, 405, 429, 501].includes(response.status)) response = await request(current, 'GET')

      if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
        const next = new URL(response.headers.get('location') as string, current)
        current = await assertPublicHttpsUrl(next.href)
        continue
      }

      const httpStatus = response.status
      const finalUrl = current.href
      if (httpStatus >= 200 && httpStatus < 300) {
        const moved = !sameDestination(start, current)
        return { status: moved ? 'redirected' : 'ok', httpStatus, finalUrl, note: moved ? 'Redirects to a different page.' : null, checkedAt }
      }
      if ([401, 403, 429].includes(httpStatus))
        return { status: 'blocked', httpStatus, finalUrl, note: 'The site refused an automated check. Check it by hand.', checkedAt }
      return { status: 'broken', httpStatus, finalUrl, note: `The server answered ${httpStatus}.`, checkedAt }
    }
    return { status: 'broken', httpStatus: null, finalUrl: current.href, note: 'Too many redirects.', checkedAt }
  } catch (error) {
    const message = (error as Error).name === 'AbortError' ? 'Timed out.' : (error as Error).message
    return { status: 'error', httpStatus: null, finalUrl: current.href, note: message, checkedAt }
  }
}

/** Checks many links with limited concurrency, in input order. */
export async function checkLinks(urls: string[], concurrency = 6): Promise<LinkCheckResult[]> {
  const results: LinkCheckResult[] = new Array(urls.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(concurrency, urls.length) }, async () => {
      while (next < urls.length) {
        const index = next++
        results[index] = await checkLink(urls[index])
      }
    }),
  )
  return results
}
