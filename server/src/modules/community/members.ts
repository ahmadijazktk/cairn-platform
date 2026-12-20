import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { publishActivity } from '../events/activity.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { type PortfolioEntryRecord, PortfolioEntryModel } from '../portfolio/portfolioEntry.model.js'
import { serializeEntries } from '../portfolio/portfolio.service.js'
import { type UserDocument, UserModel } from '../users/user.model.js'
import { CommunityPostModel, UserFollowModel } from './community.models.js'

export const memberNotFound = () => new AppError(404, 'MEMBER_NOT_FOUND', 'This member could not be found.')

/* ---------- Career titles (the existing career records, read and cached briefly) ---------- */

let titleCache: { at: number; titles: Map<string, string> } | null = null
export async function careerTitles() {
  if (!titleCache || Date.now() - titleCache.at > 5 * 60_000) {
    const careers = await CareerPathModel.find({}, { slug: 1, title: 1 }).lean()
    titleCache = { at: Date.now(), titles: new Map(careers.map((c) => [c.slug, c.title])) }
  }
  return titleCache.titles
}

export const careerRef = (titles: Map<string, string>, slug: string | null | undefined) =>
  slug && titles.has(slug) ? { slug, title: titles.get(slug)! } : null

/* ---------- Authors ---------- */

/**
 * What every member sees about another member next to their posts: name,
 * picture and chosen path. Never the email address or private profile fields.
 */
export interface AuthorView {
  id: string
  name: string
  avatarUrl: string | null
  career: { slug: string; title: string } | null
}

type AuthorSource = { _id: Types.ObjectId; status?: string | null; profile: { fullName: string; avatarUrl?: string | null; careerPath?: string | null } }

export function authorView(user: AuthorSource | undefined, titles: Map<string, string>): AuthorView {
  if (!user || user.status !== 'active') return { id: user ? String(user._id) : '', name: 'Former member', avatarUrl: null, career: null }
  return { id: String(user._id), name: user.profile.fullName, avatarUrl: user.profile.avatarUrl ?? null, career: careerRef(titles, user.profile.careerPath) }
}

/** Loads the authors of a batch of posts or comments in one query. */
export async function authorsFor(ids: Types.ObjectId[]) {
  const unique = [...new Set(ids.map(String))]
  const [users, titles] = await Promise.all([
    UserModel.find({ _id: { $in: unique } }, { 'profile.fullName': 1, 'profile.avatarUrl': 1, 'profile.careerPath': 1, status: 1 }).lean<AuthorSource[]>(),
    careerTitles(),
  ])
  const byId = new Map(users.map((u) => [String(u._id), u]))
  return (id: Types.ObjectId | null | undefined) => authorView(id ? byId.get(String(id)) : undefined, titles)
}

/* ---------- Member profiles ---------- */

async function activeMember(id: string) {
  if (!isValidObjectId(id)) throw memberNotFound()
  const user = await UserModel.findOne({ _id: id, status: 'active' }).lean()
  if (!user) throw memberNotFound()
  return user
}

/**
 * A member's community profile. Name, picture, path and community activity
 * are visible to signed-in members. The bio, skills, links and projects are
 * the learner's portfolio details, so they appear only when the learner has
 * made their portfolio public (and links only if they chose to show them).
 */
export async function memberProfile(viewer: UserDocument, id: string) {
  const user = await activeMember(id)
  const isMe = viewer._id.equals(user._id)
  const [titles, followers, following, posts, iFollow, followsMe] = await Promise.all([
    careerTitles(),
    UserFollowModel.countDocuments({ following: user._id }),
    UserFollowModel.countDocuments({ follower: user._id }),
    CommunityPostModel.countDocuments({ author: user._id, status: 'visible' }),
    isMe ? null : UserFollowModel.exists({ follower: viewer._id, following: user._id }),
    isMe ? null : UserFollowModel.exists({ follower: user._id, following: viewer._id }),
  ])
  const portfolio = user.portfolio ?? null
  const isPublic = portfolio?.visibility === 'public' && Boolean(portfolio.handle)
  let projects: Awaited<ReturnType<typeof shareableProjects>> = []
  if (isPublic) projects = (await shareableProjects(user._id)).slice(0, 6)
  return {
    member: {
      ...authorView({ ...user, status: 'active' }, titles),
      joinedAt: user.createdAt.toISOString(),
    },
    isMe,
    isFollowing: Boolean(iFollow),
    followsYou: Boolean(followsMe),
    counts: { followers, following, posts },
    /** Present only when the member's portfolio is public. */
    publicProfile: isPublic
      ? {
          handle: portfolio!.handle!,
          headline: portfolio!.headline ?? '',
          bio: user.profile.bio ?? '',
          skills: user.profile.skills ?? [],
          links: portfolio!.showLinks !== false ? { github: user.profile.githubUrl ?? null, linkedin: user.profile.linkedinUrl ?? null } : { github: null, linkedin: null },
          projects,
        }
      : null,
  }
}

/** A member's public portfolio projects: the ones they may attach to posts. */
export async function shareableProjects(userId: Types.ObjectId) {
  const entries = await PortfolioEntryModel.find({ user: userId, visibility: 'public' }).sort({ featured: -1, order: 1 }).lean<PortfolioEntryRecord[]>()
  const views = await serializeEntries(entries)
  return views.map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description.length > 240 ? `${v.description.slice(0, 237)}…` : v.description,
    repoUrl: v.repoUrl,
    liveUrl: v.liveUrl,
    technologies: v.technologies.slice(0, 8),
    imageUrl: v.images[0]?.url ?? null,
    project: v.project ? { slug: v.project.slug, title: v.project.title } : null,
  }))
}
export type SharedProject = Awaited<ReturnType<typeof shareableProjects>>[number]

/* ---------- Following ---------- */

export async function follow(viewer: UserDocument, id: string) {
  const user = await activeMember(id)
  if (viewer._id.equals(user._id)) throw new AppError(400, 'CANNOT_FOLLOW_SELF', 'You can’t follow yourself.')
  const result = await UserFollowModel.updateOne({ follower: viewer._id, following: user._id }, { $setOnInsert: { follower: viewer._id, following: user._id } }, { upsert: true })
  if (result.upsertedCount) await publishActivity({ type: 'community.user.followed', recipient: user._id, actor: viewer._id })
  return { following: true, followers: await UserFollowModel.countDocuments({ following: user._id }) }
}

export async function unfollow(viewer: UserDocument, id: string) {
  if (!isValidObjectId(id)) throw memberNotFound()
  const target = new Types.ObjectId(id)
  await UserFollowModel.deleteOne({ follower: viewer._id, following: target })
  return { following: false, followers: await UserFollowModel.countDocuments({ following: target }) }
}

/** Followers or followed members, newest first. */
export async function followList(viewer: UserDocument, id: string, which: 'followers' | 'following', page: number) {
  const user = await activeMember(id)
  const pageSize = 30
  const filter = which === 'followers' ? { following: user._id } : { follower: user._id }
  const [rows, total] = await Promise.all([
    UserFollowModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    UserFollowModel.countDocuments(filter),
  ])
  const ids = rows.map((r) => (which === 'followers' ? r.follower : r.following))
  const [author, mine] = await Promise.all([authorsFor(ids), UserFollowModel.find({ follower: viewer._id, following: { $in: ids } }, { following: 1 }).lean()])
  const followed = new Set(mine.map((m) => String(m.following)))
  return {
    members: ids.map((m) => ({ ...author(m), isFollowing: followed.has(String(m)), isMe: viewer._id.equals(m) })).filter((m) => m.name !== 'Former member'),
    page,
    total,
    hasMore: page * pageSize < total,
  }
}
