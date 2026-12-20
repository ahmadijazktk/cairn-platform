import { isValidObjectId, Types } from 'mongoose'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { AuditLogModel, type AuditLogRecord } from './auditLog.model.js'

/** Keys whose values never belong in the audit log, whatever the caller passes. */
const SECRET_KEY = /pass|token|secret|hash|cookie|authorization|apikey|api_key|email/i
const MAX_STRING = 300

function clean(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (value instanceof Date) return value.toISOString()
  if (value instanceof Types.ObjectId) return String(value)
  if (depth >= 3) return '[…]'
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => clean(v, depth + 1))
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, v] of Object.entries(value as Record<string, unknown>).slice(0, 40)) {
      if (SECRET_KEY.test(key) || key.startsWith('$')) continue
      out[key] = clean(v, depth + 1)
    }
    return out
  }
  return null
}

export const sanitizeMetadata = (metadata: Record<string, unknown>) => clean(metadata) as Record<string, unknown>

export interface AuditInput {
  action: string
  targetType: string
  targetId: string | Types.ObjectId
  metadata?: Record<string, unknown>
}

/** Records a staff action. `actor` is null for server scripts. */
export async function recordAudit(actor: Pick<UserDocument, '_id' | 'role'> | null, input: AuditInput) {
  await AuditLogModel.create({
    actor: actor?._id ?? null,
    actorRole: actor?.role ?? 'system',
    action: input.action,
    targetType: input.targetType,
    targetId: String(input.targetId),
    metadata: sanitizeMetadata(input.metadata ?? {}),
  })
}

export interface AuditQuery {
  action?: string
  targetType?: string
  targetId?: string
  actor?: string
  from?: Date
  to?: Date
  page: number
  pageSize: number
}

/** Newest first, with actors resolved to their current display name. */
export async function listAudit(q: AuditQuery) {
  const match: Record<string, unknown> = {}
  if (q.action) match.action = q.action
  if (q.targetType) match.targetType = q.targetType
  if (q.targetId) match.targetId = q.targetId
  if (q.actor && isValidObjectId(q.actor)) match.actor = new Types.ObjectId(q.actor)
  if (q.from || q.to) match.createdAt = { ...(q.from && { $gte: q.from }), ...(q.to && { $lt: q.to }) }
  const [items, total, actions] = await Promise.all([
    AuditLogModel.find(match).sort({ createdAt: -1, _id: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean<AuditLogRecord[]>(),
    AuditLogModel.countDocuments(match),
    AuditLogModel.distinct('action'),
  ])
  const people = await UserModel.find({ _id: { $in: items.map((i) => i.actor).filter(Boolean) } }, { 'profile.fullName': 1 }).lean()
  const name = new Map(people.map((p) => [String(p._id), p.profile.fullName]))
  return {
    items: items.map((i) => ({
      id: String(i._id),
      actor: i.actor ? { id: String(i.actor), name: name.get(String(i.actor)) ?? 'Deleted account' } : null,
      actorRole: i.actorRole,
      action: i.action,
      targetType: i.targetType,
      targetId: i.targetId,
      metadata: i.metadata ?? {},
      createdAt: i.createdAt.toISOString(),
    })),
    total,
    page: q.page,
    pageSize: q.pageSize,
    actions: (actions as string[]).sort(),
  }
}
