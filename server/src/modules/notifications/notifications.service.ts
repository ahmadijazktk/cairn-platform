import { isValidObjectId, type Types } from 'mongoose'
import { env } from '../../config/env.js'
import { AppError } from '../../lib/errors.js'
import { emailDeliveryEnabled, sendEmail } from '../../lib/mailer.js'
import { authorsFor } from '../community/members.js'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { type NotificationCategory, NotificationModel, type NotificationRecord } from './notification.model.js'

export const PAGE_SIZE = 20

/** Only low-volume, self-chosen notifications are ever emailed. */
const EMAILED: NotificationCategory[] = ['reminders', 'weeklySummary']

export interface NotifyInput {
  recipient: Types.ObjectId
  category: NotificationCategory
  type: string
  title: string
  message: string
  actor?: Types.ObjectId | null
  link?: string | null
  /** Names the event; the same key never notifies the same learner twice. */
  key: string
}

type Prefs = { notifications?: Record<string, boolean | undefined> | null } | null | undefined

export function wants(settings: Prefs, category: NotificationCategory) {
  if (category === 'account') return true
  return settings?.notifications?.[category] !== false
}

/**
 * Creates an in-app notification if the recipient is active and wants this
 * category, and it is not a repeat of the same event. Returns null when
 * nothing was created. Never throws for a duplicate.
 */
export async function notify(input: NotifyInput) {
  const recipient = await UserModel.findOne({ _id: input.recipient, status: 'active' }, { email: 1, settings: 1, 'profile.fullName': 1 }).lean()
  if (!recipient || !wants(recipient.settings, input.category)) return null
  if (await NotificationModel.exists({ user: input.recipient, key: input.key })) return null

  let created
  try {
    created = await NotificationModel.create({
      user: input.recipient,
      category: input.category,
      type: input.type,
      title: input.title.slice(0, 160),
      message: input.message.slice(0, 500),
      actor: input.actor ?? null,
      link: input.link ?? null,
      key: input.key,
    })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null
    throw error
  }

  if (EMAILED.includes(input.category) && recipient.settings?.notifications?.email && emailDeliveryEnabled) {
    const url = input.link ? `${env.clientUrl}${input.link}` : env.clientUrl
    const sent = await sendEmail({
      to: recipient.email,
      subject: input.title,
      text: `${input.message}\n\n${url}\n\nYou can change which emails CAIRN sends in Settings.`,
      html: `<p>${escapeHtml(input.message)}</p><p><a href="${escapeHtml(url)}">Open CAIRN</a></p><p style="color:#666;font-size:13px">You can change which emails CAIRN sends in Settings.</p>`,
    }).catch(() => false)
    if (sent) await NotificationModel.updateOne({ _id: created._id }, { $set: { emailedAt: new Date() } })
  }
  return created
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/* ---------- Reading and managing one's own notifications ---------- */

async function serialize(records: NotificationRecord[]) {
  const author = await authorsFor(records.flatMap((r) => (r.actor ? [r.actor] : [])))
  return records.map((r) => ({
    id: String(r._id),
    category: r.category,
    type: r.type,
    title: r.title,
    message: r.message,
    link: r.link ?? null,
    actor: r.actor ? author(r.actor) : null,
    read: Boolean(r.readAt),
    emailed: Boolean(r.emailedAt),
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function listNotifications(user: UserDocument, page: number, unreadOnly: boolean) {
  const filter = { user: user._id, ...(unreadOnly ? { readAt: null } : {}) }
  const [records, total, unread] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<NotificationRecord[]>(),
    NotificationModel.countDocuments(filter),
    unreadCount(user._id),
  ])
  return { notifications: await serialize(records), page, pageSize: PAGE_SIZE, total, hasMore: page * PAGE_SIZE < total, unread }
}

export const unreadCount = (userId: Types.ObjectId) => NotificationModel.countDocuments({ user: userId, readAt: null })

export async function latestNotifications(userId: Types.ObjectId, limit: number) {
  const records = await NotificationModel.find({ user: userId }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean<NotificationRecord[]>()
  return serialize(records)
}

const notFound = () => new AppError(404, 'NOT_FOUND', 'That notification was not found.')

export async function setRead(user: UserDocument, id: string, read: boolean) {
  if (!isValidObjectId(id)) throw notFound()
  // Matching on the owner means nobody can touch another learner's notifications.
  const result = await NotificationModel.updateOne({ _id: id, user: user._id }, { $set: { readAt: read ? new Date() : null } })
  if (result.matchedCount === 0) throw notFound()
  return { unread: await unreadCount(user._id) }
}

export async function markAllRead(user: UserDocument) {
  await NotificationModel.updateMany({ user: user._id, readAt: null }, { $set: { readAt: new Date() } })
  return { unread: 0 }
}

export async function removeNotification(user: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw notFound()
  const result = await NotificationModel.deleteOne({ _id: id, user: user._id })
  if (result.deletedCount === 0) throw notFound()
  return { unread: await unreadCount(user._id) }
}

export async function clearRead(user: UserDocument) {
  await NotificationModel.deleteMany({ user: user._id, readAt: { $ne: null } })
  return { unread: await unreadCount(user._id) }
}
