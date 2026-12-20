import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { authorsFor } from '../community/members.js'
import { calendarOf, serializeGoals, streakOf, weekProgress } from '../learning/tracking.service.js'
import { notify } from '../notifications/notifications.service.js'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { PartnershipModel, type PartnershipRecord } from './partnership.model.js'

/** Active partnerships plus requests a member has sent and not had answered. */
export const MAX_OPEN = 5
/** After a decline, the same member cannot ask again for this long. */
export const DECLINE_COOLDOWN_DAYS = 14

const notFound = () => new AppError(404, 'PARTNERSHIP_NOT_FOUND', 'That partnership could not be found.')
const pairKeyOf = (a: Types.ObjectId, b: Types.ObjectId) => [String(a), String(b)].sort().join(':')
const sideOf = (p: Pick<PartnershipRecord, 'requester'>, userId: Types.ObjectId) => (p.requester.equals(userId) ? 'requester' : 'recipient')
const otherOf = (p: Pick<PartnershipRecord, 'requester' | 'recipient'>, userId: Types.ObjectId) => (p.requester.equals(userId) ? p.recipient : p.requester)

async function ownPartnership(user: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw notFound()
  const p = await PartnershipModel.findOne({ _id: id, $or: [{ requester: user._id }, { recipient: user._id }] }).lean<PartnershipRecord>()
  if (!p) throw notFound()
  return p
}

const openCount = (userId: Types.ObjectId) =>
  PartnershipModel.countDocuments({ $or: [{ requester: userId, status: { $in: ['pending', 'active'] } }, { recipient: userId, status: 'active' }] })

/**
 * The summary a partner sees, and only while they are partners and this
 * member shares: streak, this week's active days and completed activities,
 * and whether the weekly goal is on track. No activity details, no profile
 * data beyond what members already see.
 */
async function sharedProgress(partnerId: Types.ObjectId) {
  const partner = await UserModel.findById(partnerId, { settings: 1, learningGoals: 1, status: 1 })
  if (!partner || partner.status !== 'active') return null
  const cal = calendarOf(partner)
  const goals = serializeGoals(partner)
  const [streak, week] = await Promise.all([streakOf(partner._id, cal.today), weekProgress(partner._id, goals, cal.weekStart, cal.today)])
  return {
    currentStreak: streak.current,
    longestStreak: streak.longest,
    activeToday: streak.activeToday,
    lastActiveDate: streak.lastActiveDate,
    week: {
      activeDays: week.activeDays,
      activities: week.activities,
      goal: goals.paused || week.goal.targets.length === 0 ? null : { met: week.goal.met, targetsMet: week.goal.targets.filter((t) => t.met).length, targets: week.goal.targets.length },
    },
  }
}

export async function listPartners(user: UserDocument) {
  const records = await PartnershipModel.find({
    $or: [{ requester: user._id }, { recipient: user._id }],
    status: { $in: ['pending', 'active'] },
  })
    .sort({ updatedAt: -1 })
    .lean<PartnershipRecord[]>()
  const author = await authorsFor(records.map((p) => otherOf(p, user._id)))
  const today = calendarOf(user).today

  const active = await Promise.all(
    records
      .filter((p) => p.status === 'active')
      .map(async (p) => {
        const mine = sideOf(p, user._id)
        const theirs = mine === 'requester' ? 'recipient' : 'requester'
        const partnerId = otherOf(p, user._id)
        return {
          id: String(p._id),
          partner: author(partnerId),
          since: (p.respondedAt ?? p.createdAt).toISOString(),
          iShare: p.sharing?.[mine] !== false,
          theyShare: p.sharing?.[theirs] !== false,
          progress: p.sharing?.[theirs] !== false ? await sharedProgress(partnerId) : null,
          encouragedToday: p.encouraged?.[mine] === today,
        }
      }),
  )
  const pending = records.filter((p) => p.status === 'pending')
  return {
    active,
    incoming: pending.filter((p) => p.recipient.equals(user._id)).map((p) => ({ id: String(p._id), member: author(p.requester), message: p.message ?? '', createdAt: p.createdAt.toISOString() })),
    outgoing: pending.filter((p) => p.requester.equals(user._id)).map((p) => ({ id: String(p._id), member: author(p.recipient), message: p.message ?? '', createdAt: p.createdAt.toISOString() })),
    limit: MAX_OPEN,
  }
}

/** Where the viewer stands with one member, for the button on their profile. */
export async function partnershipWith(user: UserDocument, otherId: string) {
  if (!isValidObjectId(otherId) || user._id.equals(otherId)) return { state: 'none' as const, id: null }
  const p = await PartnershipModel.findOne({ pairKey: pairKeyOf(user._id, new Types.ObjectId(otherId)), open: true }).lean<PartnershipRecord>()
  if (!p) return { state: 'none' as const, id: null }
  if (p.status === 'active') return { state: 'active' as const, id: String(p._id) }
  return { state: p.requester.equals(user._id) ? ('outgoing' as const) : ('incoming' as const), id: String(p._id) }
}

export async function requestPartner(user: UserDocument, targetId: string, message: string) {
  if (!isValidObjectId(targetId)) throw new AppError(404, 'MEMBER_NOT_FOUND', 'This member could not be found.')
  if (user._id.equals(targetId)) throw new AppError(400, 'SELF_PARTNER', 'You can’t be your own accountability partner.')
  const target = await UserModel.findOne({ _id: targetId, status: 'active' }, { _id: 1 }).lean()
  if (!target) throw new AppError(404, 'MEMBER_NOT_FOUND', 'This member could not be found.')
  const pairKey = pairKeyOf(user._id, target._id)

  const existing = await PartnershipModel.findOne({ pairKey, open: true }).lean<PartnershipRecord>()
  if (existing?.status === 'active') throw new AppError(409, 'ALREADY_PARTNERS', 'You are already accountability partners.')
  if (existing) throw new AppError(409, 'REQUEST_PENDING', existing.requester.equals(user._id) ? 'Your request is waiting for an answer.' : 'They have already asked you. Accept their request instead.')

  const since = new Date(Date.now() - DECLINE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000)
  if (await PartnershipModel.exists({ requester: user._id, recipient: target._id, status: 'declined', respondedAt: { $gte: since } }))
    throw new AppError(409, 'RECENTLY_DECLINED', 'This member declined a recent request. Give it some time before asking again.')
  if ((await openCount(user._id)) >= MAX_OPEN)
    throw new AppError(409, 'PARTNER_LIMIT', `You can have up to ${MAX_OPEN} partners and open requests at once.`)

  let created
  try {
    created = await PartnershipModel.create({ requester: user._id, recipient: target._id, pairKey, message })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError(409, 'REQUEST_PENDING', 'There is already an open request between you.')
    throw error
  }
  await notify({
    recipient: target._id,
    actor: user._id,
    category: 'partners',
    type: 'partner.request',
    title: 'Accountability partner request',
    message: `${user.profile.fullName} would like to be accountability partners. If you accept, you each see the other’s streak and weekly progress.`,
    link: '/dashboard/partners',
    key: `partner-request:${String(created._id)}`,
  })
  return partnershipWith(user, String(target._id))
}

export async function respond(user: UserDocument, id: string, accept: boolean) {
  const p = await ownPartnership(user, id)
  if (p.status !== 'pending' || !p.recipient.equals(user._id)) throw notFound()
  if (accept && (await openCount(user._id)) >= MAX_OPEN)
    throw new AppError(409, 'PARTNER_LIMIT', `You can have up to ${MAX_OPEN} partners and open requests at once. End one first.`)
  const result = await PartnershipModel.updateOne(
    { _id: p._id, status: 'pending' },
    { $set: accept ? { status: 'active', respondedAt: new Date() } : { status: 'declined', open: false, respondedAt: new Date() } },
  )
  if (result.modifiedCount === 0) throw notFound()
  if (accept)
    await notify({
      recipient: p.requester,
      actor: user._id,
      category: 'partners',
      type: 'partner.accepted',
      title: 'Partner request accepted',
      message: `${user.profile.fullName} accepted. You can now see each other’s streak and weekly progress.`,
      link: '/dashboard/partners',
      key: `partner-accepted:${String(p._id)}`,
    })
  return listPartners(user)
}

/** Withdraws one's own request, or ends an active partnership. Either side can end it, quietly. */
export async function endPartnership(user: UserDocument, id: string) {
  const p = await ownPartnership(user, id)
  if (p.status === 'pending' && p.requester.equals(user._id)) {
    await PartnershipModel.updateOne({ _id: p._id, status: 'pending' }, { $set: { status: 'cancelled', open: false, endedAt: new Date(), endedBy: user._id } })
  } else if (p.status === 'active') {
    await PartnershipModel.updateOne({ _id: p._id, status: 'active' }, { $set: { status: 'ended', open: false, endedAt: new Date(), endedBy: user._id } })
  } else {
    throw notFound()
  }
  return listPartners(user)
}

export async function setSharing(user: UserDocument, id: string, share: boolean) {
  const p = await ownPartnership(user, id)
  if (p.status !== 'active') throw notFound()
  await PartnershipModel.updateOne({ _id: p._id }, { $set: { [`sharing.${sideOf(p, user._id)}`]: share } })
  return listPartners(user)
}

/** A short note of encouragement, at most once a day to each partner. */
export async function encourage(user: UserDocument, id: string, message: string) {
  const p = await ownPartnership(user, id)
  if (p.status !== 'active') throw notFound()
  const side = sideOf(p, user._id)
  const today = calendarOf(user).today
  const result = await PartnershipModel.updateOne({ _id: p._id, status: 'active', [`encouraged.${side}`]: { $ne: today } }, { $set: { [`encouraged.${side}`]: today } })
  if (result.modifiedCount === 0) throw new AppError(429, 'ALREADY_ENCOURAGED', 'You’ve already encouraged them today. Try again tomorrow.')
  await notify({
    recipient: otherOf(p, user._id),
    actor: user._id,
    category: 'partners',
    type: 'partner.encouragement',
    title: `${user.profile.fullName} sent encouragement`,
    message: message || 'Keep going. You’ve got this.',
    link: '/dashboard/partners',
    key: `encourage:${String(p._id)}:${side}:${today}`,
  })
  return listPartners(user)
}
