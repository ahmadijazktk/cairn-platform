/**
 * Checks resource URLs and stores each result (status, HTTP code, final URL,
 * date) on the resource, where admins can see it. Nothing is downloaded beyond
 * the response headers. Results describe the moment of the check only.
 *
 *   npm run verify:links                 (published resources, least recently checked first)
 *   npm run verify:links -- --limit 50
 *   npm run verify:links -- slug-one slug-two
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { checkLinks } from '../modules/resources/linkCheck.js'
import { ResourceModel } from '../modules/resources/resource.model.js'

const args = process.argv.slice(2)
const limitAt = args.indexOf('--limit')
const limit = limitAt >= 0 ? Math.max(1, Number(args[limitAt + 1]) || 0) : 0
const slugs = args.filter((a, i) => !a.startsWith('--') && i !== limitAt + 1)

try {
  await connectDatabase()
  const query = ResourceModel.find(slugs.length ? { slug: { $in: slugs } } : { status: 'published' }, { slug: 1, url: 1 })
    .sort({ 'verification.checkedAt': 1, order: 1 })
  if (limit) query.limit(limit)
  const resources = await query.lean()

  console.info(`Checking ${resources.length} link${resources.length === 1 ? '' : 's'}…`)
  const results = await checkLinks(resources.map((r) => r.url))
  const counts: Record<string, number> = {}
  for (const [i, resource] of resources.entries()) {
    const result = results[i]
    await ResourceModel.updateOne({ _id: resource._id }, { $set: { verification: result } })
    counts[result.status] = (counts[result.status] ?? 0) + 1
    if (result.status !== 'ok')
      console.info(`  ${result.status.padEnd(10)} ${resource.slug}  ${result.httpStatus ?? ''} ${result.note ?? result.finalUrl ?? ''}`)
  }
  console.info(Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'Nothing to check.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
