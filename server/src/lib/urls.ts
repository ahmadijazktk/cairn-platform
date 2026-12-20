import { z } from 'zod'

/** Hosts that are never a public website: local names and private or loopback addresses. */
function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [a, b] = host.split('.').map(Number) as [number, number]
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
  }
  return host.includes(':') // IPv6 literals: not accepted for portfolio links
}

function parseUrl(value: string) {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

/**
 * A public https link a learner submits (a live site, a design file…).
 * Checked for shape only: CAIRN does not claim the address works.
 */
export const publicUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    const url = parseUrl(value)
    return Boolean(url && url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.') && !isPrivateHost(url.hostname))
  }, 'Enter a full public https:// link.')

const repoHosts = new Set(['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org'])

/** A repository page: https on a known code host, with an owner and a repository name. */
export const repoUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    const url = parseUrl(value)
    if (!url || url.protocol !== 'https:' || url.username || url.password) return false
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const parts = url.pathname.split('/').filter(Boolean)
    return repoHosts.has(host) && parts.length >= 2 && parts.every((part) => /^[A-Za-z0-9_.-]+$/.test(part))
  }, 'Enter a repository link such as https://github.com/you/project (GitHub, GitLab, Bitbucket or Codeberg).')
