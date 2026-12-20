import { isValidObjectId, type Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { ProjectModel } from '../projects/project.model.js'
import { imageUrl, ownImageIds, pruneImages } from '../projects/projectImages.js'
import { type SubmissionRecord, SubmissionModel } from '../projects/submission.model.js'
import { UserModel } from '../users/user.model.js'
import { type PortfolioEntryRecord, PortfolioEntryModel } from './portfolioEntry.model.js'

const entryNotFound = () => new AppError(404, 'ENTRY_NOT_FOUND', 'That portfolio entry does not exist.')
export const portfolioNotFound = () => new AppError(404, 'PORTFOLIO_NOT_FOUND', 'This portfolio is not available.')
const MAX_ENTRIES = 50

/** Handles that would clash with app routes or mislead visitors. */
const reservedHandles = new Set([
  'admin', 'administrator', 'api', 'app', 'cairn', 'dashboard', 'help', 'login', 'logout', 'me', 'new', 'portfolio',
  'profile', 'projects', 'root', 'settings', 'signin', 'signup', 'staff', 'support', 'system', 'team', 'u', 'user', 'www',
])

export interface PortfolioSettingsInput {
  handle?: string | null
  visibility?: 'private' | 'public'
  headline?: string
  showLinks?: boolean
}

function settingsOf(user: { portfolio?: { handle?: string | null; visibility?: string | null; headline?: string | null; showLinks?: boolean | null } | null }) {
  const p = user.portfolio ?? {}
  return {
    handle: p.handle ?? null,
    visibility: (p.visibility ?? 'private') as 'private' | 'public',
    headline: p.headline ?? '',
    showLinks: p.showLinks ?? true,
  }
}

/* ---------- Entries ---------- */

type EntryContext = { submissions: Map<string, SubmissionRecord>; projects: Map<string, { slug: string; title: string; career: string; difficulty: string }> }

async function contextFor(entries: PortfolioEntryRecord[]): Promise<EntryContext> {
  const submissionIds = entries.flatMap((e) => (e.submission ? [e.submission] : []))
  const submissions = await SubmissionModel.find({ _id: { $in: submissionIds } }).lean<SubmissionRecord[]>()
  const projects = await ProjectModel.find({ _id: { $in: submissions.map((s) => s.project) } }, { slug: 1, title: 1, career: 1, difficulty: 1 }).lean()
  return {
    submissions: new Map(submissions.map((s) => [String(s._id), s])),
    projects: new Map(projects.map((p) => [String(p._id), { slug: p.slug, title: p.title, career: p.career, difficulty: p.difficulty }])),
  }
}

/** One entry as shown in the editor and on the public page. CAIRN entries read their details from the submission. */
function serializeEntry(e: PortfolioEntryRecord, ctx: EntryContext) {
  const base = { id: String(e._id), kind: e.kind, visibility: e.visibility, featured: e.featured, order: e.order }
  if (e.kind === 'cairn') {
    const s = e.submission ? ctx.submissions.get(String(e.submission)) : undefined
    if (!s) return null
    const project = ctx.projects.get(String(s.project)) ?? null
    return {
      ...base,
      title: project?.title ?? s.projectSlug,
      description: s.description,
      repoUrl: s.repoUrl ?? null,
      liveUrl: s.liveUrl ?? null,
      technologies: s.technologies,
      images: s.images.map((id) => ({ id: String(id), url: imageUrl(id) })),
      learned: s.learned,
      challenges: s.challenges ?? '',
      project,
      submissionId: String(s._id),
    }
  }
  return {
    ...base,
    title: e.title ?? '',
    description: e.description ?? '',
    repoUrl: e.repoUrl ?? null,
    liveUrl: e.liveUrl ?? null,
    technologies: e.technologies,
    images: e.images.map((id) => ({ id: String(id), url: imageUrl(id) })),
    learned: '',
    challenges: '',
    project: null,
    submissionId: null,
  }
}
export type PortfolioEntryView = NonNullable<ReturnType<typeof serializeEntry>>

export async function serializeEntries(entries: PortfolioEntryRecord[]) {
  const ctx = await contextFor(entries)
  return entries.map((e) => serializeEntry(e, ctx)).filter((e): e is PortfolioEntryView => e !== null)
}

/** The learner's own portfolio: settings, every entry (private ones too), and submissions not yet added. */
export async function getMyPortfolio(userId: Types.ObjectId) {
  const [user, entries, submissions] = await Promise.all([
    UserModel.findById(userId, { portfolio: 1 }).lean(),
    PortfolioEntryModel.find({ user: userId }).sort({ order: 1, createdAt: 1 }).lean<PortfolioEntryRecord[]>(),
    SubmissionModel.find({ user: userId }).sort({ updatedAt: -1 }).lean<SubmissionRecord[]>(),
  ])
  const added = new Set(entries.flatMap((e) => (e.submission ? [String(e.submission)] : [])))
  const projects = await ProjectModel.find({ _id: { $in: submissions.map((s) => s.project) } }, { title: 1 }).lean()
  const titles = new Map(projects.map((p) => [String(p._id), p.title]))
  return {
    settings: settingsOf(user ?? {}),
    entries: await serializeEntries(entries),
    availableSubmissions: submissions
      .filter((s) => !added.has(String(s._id)))
      .map((s) => ({ id: String(s._id), projectSlug: s.projectSlug, title: titles.get(String(s.project)) ?? s.projectSlug, updatedAt: s.updatedAt.toISOString() })),
  }
}

export async function updateSettings(userId: Types.ObjectId, input: PortfolioSettingsInput) {
  const user = await UserModel.findById(userId, { portfolio: 1 }).lean()
  const current = settingsOf(user ?? {})
  const next = { ...current, ...input }
  if (input.handle !== undefined) {
    const handle = input.handle ? input.handle.toLowerCase() : null
    if (handle && reservedHandles.has(handle)) throw new AppError(409, 'HANDLE_TAKEN', 'That address is not available.', { handle: 'That address is not available.' })
    next.handle = handle
  }
  if (next.visibility === 'public' && !next.handle)
    throw new AppError(400, 'VALIDATION_ERROR', 'Choose an address before making your portfolio public.', { handle: 'Choose an address before making your portfolio public.' })
  try {
    await UserModel.updateOne({ _id: userId }, { $set: { portfolio: next } }, { runValidators: true })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError(409, 'HANDLE_TAKEN', 'That address is already taken.', { handle: 'That address is already taken.' })
    throw error
  }
  return next
}

export interface ExternalEntryInput {
  title: string
  description: string
  repoUrl?: string | null
  liveUrl?: string | null
  technologies: string[]
  images: string[]
}

async function nextOrder(userId: Types.ObjectId) {
  const count = await PortfolioEntryModel.countDocuments({ user: userId })
  if (count >= MAX_ENTRIES) throw new AppError(409, 'PORTFOLIO_FULL', `A portfolio can hold up to ${MAX_ENTRIES} projects.`)
  const last = await PortfolioEntryModel.findOne({ user: userId }, { order: 1 }).sort({ order: -1 }).lean()
  return (last?.order ?? -1) + 1
}

async function entryView(userId: Types.ObjectId, id: Types.ObjectId) {
  const entry = await PortfolioEntryModel.findOne({ _id: id, user: userId }).lean<PortfolioEntryRecord>()
  return (await serializeEntries(entry ? [entry] : []))[0]!
}

/** Adds one of the user's own project submissions to the portfolio. */
export async function addSubmissionEntry(userId: Types.ObjectId, submissionId: string) {
  if (!isValidObjectId(submissionId)) throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'That submission does not exist.')
  const submission = await SubmissionModel.findOne({ _id: submissionId, user: userId }, { _id: 1 }).lean()
  if (!submission) throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'That submission does not exist.')
  try {
    const entry = await PortfolioEntryModel.create({ user: userId, kind: 'cairn', submission: submission._id, order: await nextOrder(userId) })
    return entryView(userId, entry._id)
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError(409, 'ALREADY_IN_PORTFOLIO', 'This project is already in your portfolio.')
    throw error
  }
}

export async function addExternalEntry(userId: Types.ObjectId, input: ExternalEntryInput) {
  if (!input.repoUrl && !input.liveUrl)
    throw new AppError(400, 'VALIDATION_ERROR', 'Add a repository link, a live link or both.', { repoUrl: 'Add a repository link, a live link or both.' })
  const images = await ownImageIds(userId, input.images)
  const entry = await PortfolioEntryModel.create({
    user: userId,
    kind: 'external',
    title: input.title,
    description: input.description,
    repoUrl: input.repoUrl || null,
    liveUrl: input.liveUrl || null,
    technologies: [...new Set(input.technologies)],
    images,
    order: await nextOrder(userId),
  })
  return entryView(userId, entry._id)
}

export interface EntryPatch extends Partial<ExternalEntryInput> {
  visibility?: 'private' | 'public'
  featured?: boolean
}

async function ownEntry(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw entryNotFound()
  const entry = await PortfolioEntryModel.findOne({ _id: id, user: userId }).lean<PortfolioEntryRecord>()
  if (!entry) throw entryNotFound()
  return entry
}

/** Visibility and featuring for any entry; details only for external entries (CAIRN entries are edited through their submission). */
export async function updateEntry(userId: Types.ObjectId, id: string, patch: EntryPatch) {
  const entry = await ownEntry(userId, id)
  const { visibility, featured, images, ...details } = patch
  const set: Record<string, unknown> = {}
  if (visibility !== undefined) set.visibility = visibility
  if (featured !== undefined) set.featured = featured
  const editsDetails = images !== undefined || Object.values(details).some((v) => v !== undefined)
  if (editsDetails && entry.kind === 'cairn')
    throw new AppError(409, 'EDIT_SUBMISSION', 'Edit this project’s details through its submission.')
  if (editsDetails) {
    const merged = {
      repoUrl: details.repoUrl !== undefined ? details.repoUrl || null : entry.repoUrl,
      liveUrl: details.liveUrl !== undefined ? details.liveUrl || null : entry.liveUrl,
    }
    if (!merged.repoUrl && !merged.liveUrl)
      throw new AppError(400, 'VALIDATION_ERROR', 'Add a repository link, a live link or both.', { repoUrl: 'Add a repository link, a live link or both.' })
    Object.assign(set, merged)
    if (details.title !== undefined) set.title = details.title
    if (details.description !== undefined) set.description = details.description
    if (details.technologies !== undefined) set.technologies = [...new Set(details.technologies)]
    if (images !== undefined) set.images = await ownImageIds(userId, images)
  }
  await PortfolioEntryModel.updateOne({ _id: entry._id, user: userId }, { $set: set }, { runValidators: true })
  if (images !== undefined) await pruneImages(userId)
  return entryView(userId, entry._id)
}

/** Removes an entry from the portfolio. A CAIRN project's submission is kept. */
export async function deleteEntry(userId: Types.ObjectId, id: string) {
  const entry = await ownEntry(userId, id)
  await PortfolioEntryModel.deleteOne({ _id: entry._id, user: userId })
  await pruneImages(userId)
}

/** Sets the display order: `ids` must be exactly the user's entries. */
export async function reorderEntries(userId: Types.ObjectId, ids: string[]) {
  const entries = await PortfolioEntryModel.find({ user: userId }, { _id: 1 }).lean()
  const own = new Set(entries.map((e) => String(e._id)))
  if (ids.length !== own.size || new Set(ids).size !== ids.length || ids.some((id) => !own.has(id)))
    throw new AppError(400, 'VALIDATION_ERROR', 'The order must list each of your portfolio projects once.', { ids: 'List each of your portfolio projects once.' })
  await PortfolioEntryModel.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id, user: userId }, update: { $set: { order } } } })))
  const ordered = await PortfolioEntryModel.find({ user: userId }).sort({ order: 1 }).lean<PortfolioEntryRecord[]>()
  return serializeEntries(ordered)
}

/* ---------- The public page ---------- */

/**
 * A public portfolio: only when the owner made it public, and only their
 * public entries. Never includes the email address or private profile data.
 */
export async function getPublicPortfolio(handle: string) {
  const user = await UserModel.findOne({ 'portfolio.handle': handle.toLowerCase(), 'portfolio.visibility': 'public', status: 'active' }).lean()
  if (!user) throw portfolioNotFound()
  const settings = settingsOf(user)
  const [entries, career] = await Promise.all([
    PortfolioEntryModel.find({ user: user._id, visibility: 'public' }).sort({ featured: -1, order: 1 }).lean<PortfolioEntryRecord[]>(),
    user.profile.careerPath ? CareerPathModel.findOne({ slug: user.profile.careerPath }, { title: 1 }).lean() : null,
  ])
  const views = await serializeEntries(entries)
  return {
    handle: settings.handle,
    name: user.profile.fullName,
    avatarUrl: user.profile.avatarUrl ?? null,
    headline: settings.headline,
    bio: user.profile.bio ?? '',
    careerPath: career ? { slug: user.profile.careerPath, title: career.title } : null,
    skills: user.profile.skills ?? [],
    links: settings.showLinks ? { github: user.profile.githubUrl ?? null, linkedin: user.profile.linkedinUrl ?? null } : { github: null, linkedin: null },
    // Visitors see what the learner wrote, not their private flags.
    projects: views.map(({ visibility: _v, order: _o, submissionId: _s, ...rest }) => rest),
  }
}
