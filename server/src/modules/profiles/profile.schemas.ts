import { z } from 'zod'
import { careerPathSlugs, experienceLevels, interestAreas } from '../../config/catalog.js'

/** Empty strings from cleared form fields mean "no value". */
const nullableEnum = <T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z
    .union([z.enum(values, { error: message }), z.literal(''), z.null()])
    .transform((value) => value || null)

/**
 * An optional link to a profile on a given site. Accepts "github.com/name" or a
 * full URL, stores the normalised https URL, and rejects any other host, which
 * also rules out javascript: and data: URLs.
 */
function profileLink(hosts: string[], label: string, pathPattern: RegExp) {
  const message = `Enter a ${label} profile link, like https://${hosts[0]}/your-name.`
  return z
    .union([z.string().trim().max(200, message), z.null()])
    .transform((value, ctx) => {
      if (!value) return null
      let url: URL
      try {
        url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
      } catch {
        ctx.addIssue({ code: 'custom', message })
        return z.NEVER
      }
      const host = url.hostname.toLowerCase()
      if (!hosts.includes(host) || !pathPattern.test(url.pathname)) {
        ctx.addIssue({ code: 'custom', message })
        return z.NEVER
      }
      return `https://${host}${url.pathname.replace(/\/$/, '')}`
    })
}

const skillsSchema = z
  .array(z.string().trim().min(1).max(40, 'Keep each skill under 40 characters.'), { error: 'Skills must be a list.' })
  .max(20, 'Add up to 20 skills.')
  .transform((skills) => {
    const seen = new Set<string>()
    return skills.filter((skill) => {
      const key = skill.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  })

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(80, 'Use 80 characters or fewer.'),
    bio: z.string().trim().max(280, 'Keep your bio to 280 characters.'),
    experienceLevel: nullableEnum(experienceLevels, 'Choose an experience level from the list.'),
    interests: z
      .array(z.enum(interestAreas, { error: 'Choose interests from the list.' }))
      .max(interestAreas.length)
      .transform((values) => [...new Set(values)]),
    careerGoals: z.string().trim().max(500, 'Keep your career goals to 500 characters.'),
    careerPath: nullableEnum(careerPathSlugs, 'Choose a career path from the list.'),
    skills: skillsSchema,
    githubUrl: profileLink(['github.com', 'www.github.com'], 'GitHub', /^\/[A-Za-z0-9-]{1,39}\/?$/),
    linkedinUrl: profileLink(['linkedin.com', 'www.linkedin.com'], 'LinkedIn', /^\/(in|pub)\/[^/]{2,100}\/?$/),
  })
  .partial()
  .strict()
