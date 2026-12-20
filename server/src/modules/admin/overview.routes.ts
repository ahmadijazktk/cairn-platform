/**
 * The admin overview: statistics, AI status and usage, the audit log and
 * platform settings. Each route names the permission it needs.
 */
import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { validationError } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { getAuth, requirePermission } from '../../middleware/auth.js'
import { AIUsageModel } from '../ai/aiUsage.model.js'
import { aiConfig, aiConfigProblem, aiLimits } from '../ai/config.js'
import { listAudit, recordAudit } from '../audit/audit.service.js'
import { getPlatformSettings, platformSettingsSchema, savePlatformSettings } from '../platform/platform.service.js'
import { platformStats } from './stats.service.js'

export const overviewRouter = Router()

const DAY = 86_400_000
const MAX_RANGE_DAYS = 366

/** `from` and `to` as YYYY-MM-DD (UTC days, `to` inclusive). Defaults to the last 30 days. */
function rangeOf(query: unknown) {
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.')
  const { from, to } = parse(z.object({ from: day.optional(), to: day.optional() }), query)
  const end = to ? new Date(`${to}T00:00:00.000Z`).getTime() + DAY : Date.now()
  const start = from ? new Date(`${from}T00:00:00.000Z`).getTime() : end - 30 * DAY
  if (Number.isNaN(start) || Number.isNaN(end)) throw validationError({ from: 'Use a real date.' })
  if (start >= end) throw validationError({ from: 'The start date must be before the end date.' })
  if (end - start > MAX_RANGE_DAYS * DAY) throw validationError({ from: `Choose a range of at most ${MAX_RANGE_DAYS} days.` })
  return { from: new Date(start), to: new Date(end) }
}

overviewRouter.get('/stats', requirePermission('stats.view'), async (req: Request, res: Response) => {
  const { from, to } = rangeOf(req.query)
  res.json(await platformStats(from, to))
})

/**
 * AI provider status and usage. Shows which provider and model are configured
 * and why AI is unavailable when it is, but never the key or base URL.
 * Token and cost totals only include requests where the provider reported them.
 */
overviewRouter.get('/ai/usage', requirePermission('ai.view'), async (req: Request, res: Response) => {
  const { from, to } = rangeOf(req.query)
  const match = { createdAt: { $gte: from, $lt: to } }
  const [rows, failures] = await Promise.all([
    AIUsageModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: { feature: '$feature', provider: '$provider', model: '$model' },
          requests: { $sum: 1 },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
          users: { $addToSet: '$user' },
          inputTokens: { $sum: { $ifNull: ['$inputTokens', 0] } },
          outputTokens: { $sum: { $ifNull: ['$outputTokens', 0] } },
          withTokens: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$totalTokens', null] }, null] }, 1, 0] } },
          estimatedCostUsd: { $sum: { $ifNull: ['$estimatedCostUsd', 0] } },
          withCost: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$estimatedCostUsd', null] }, null] }, 1, 0] } },
          avgLatencyMs: { $avg: '$latencyMs' },
        },
      },
      { $sort: { requests: -1 } },
    ]),
    AIUsageModel.aggregate<{ _id: { feature: string; errorCode: string | null }; n: number; last: Date }>([
      { $match: { ...match, status: 'error' } },
      { $group: { _id: { feature: '$feature', errorCode: '$errorCode' }, n: { $sum: 1 }, last: { $max: '$createdAt' } } },
      { $sort: { n: -1 } },
      { $limit: 20 },
    ]),
  ])
  const config = aiConfig()
  res.json({
    range: { from: from.toISOString(), to: to.toISOString() },
    configured: Boolean(config),
    provider: config?.provider ?? null,
    providerLabel: config?.label ?? null,
    model: config?.model ?? null,
    pricesConfigured: Boolean(config?.prices),
    problem: aiConfigProblem(),
    limits: aiLimits(),
    usage: rows.map((r) => ({
      ...r._id,
      requests: r.requests,
      failed: r.failed,
      users: (r.users as unknown[]).filter(Boolean).length,
      inputTokens: r.withTokens ? r.inputTokens : null,
      outputTokens: r.withTokens ? r.outputTokens : null,
      requestsWithTokenCounts: r.withTokens,
      estimatedCostUsd: r.withCost ? Math.round(r.estimatedCostUsd * 1e4) / 1e4 : null,
      requestsWithCostEstimate: r.withCost,
      avgLatencyMs: Math.round(r.avgLatencyMs),
    })),
    failures: failures.map((f) => ({ feature: f._id.feature, errorCode: f._id.errorCode ?? 'unknown', count: f.n, lastAt: f.last.toISOString() })),
  })
})

overviewRouter.get('/audit', requirePermission('audit.view'), async (req: Request, res: Response) => {
  const q = parse(
    z.object({
      action: z.string().trim().max(60).optional(),
      targetType: z.string().trim().max(40).optional(),
      targetId: z.string().trim().max(120).optional(),
      actor: z.string().trim().max(40).optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
    }),
    req.query,
  )
  const range = req.query.from || req.query.to ? rangeOf(req.query) : {}
  res.json(await listAudit({ ...q, ...range }))
})

overviewRouter.get('/settings', requirePermission('settings.manage'), async (_req: Request, res: Response) => {
  res.json({ settings: await getPlatformSettings() })
})

overviewRouter.put('/settings', requirePermission('settings.manage'), async (req: Request, res: Response) => {
  const input = parse(platformSettingsSchema, req.body)
  const admin = getAuth(req).user
  const { settings, changed } = await savePlatformSettings(admin, input)
  if (changed.length)
    await recordAudit(admin, {
      action: 'settings.updated',
      targetType: 'settings',
      targetId: 'platform',
      metadata: { changed, announcementActive: settings.announcement.active, maintenanceActive: settings.maintenance.active, autoHoldReports: settings.moderation.autoHoldReports },
    })
  res.json({ settings })
})
