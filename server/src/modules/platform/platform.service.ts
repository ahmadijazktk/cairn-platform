import { z } from 'zod'
import { httpsUrlSchema } from '../resources/resources.schemas.js'
import type { UserDocument } from '../users/user.model.js'
import { PlatformSettingsModel } from './platformSettings.model.js'

export const DEFAULT_COMMUNITY_RULES = [
  'Be kind and specific.',
  'Share what you tried when you ask for help.',
  'Don’t post anyone’s private information.',
  'Report anything that breaks these rules.',
]
export const DEFAULT_AUTO_HOLD_REPORTS = 3

/** The settings document, without creating it: until an admin saves, defaults apply. */
async function load() {
  return PlatformSettingsModel.findOne({ key: 'platform' }).lean()
}

export async function getPlatformSettings() {
  const s = await load()
  return {
    announcement: {
      active: s?.announcement?.active ?? false,
      message: s?.announcement?.message ?? '',
      tone: (s?.announcement?.tone ?? 'info') as 'info' | 'success' | 'warning',
      linkUrl: s?.announcement?.linkUrl ?? null,
      linkLabel: s?.announcement?.linkLabel ?? null,
    },
    maintenance: { active: s?.maintenance?.active ?? false, message: s?.maintenance?.message ?? '' },
    communityRules: s?.communityRules?.length ? [...s.communityRules] : DEFAULT_COMMUNITY_RULES,
    customRules: Boolean(s?.communityRules?.length),
    moderation: { autoHoldReports: s?.moderation?.autoHoldReports ?? DEFAULT_AUTO_HOLD_REPORTS },
    updatedAt: s?.updatedAt?.toISOString() ?? null,
  }
}

/** What every visitor may see: active notices and the community rules. */
export async function publicPlatformInfo() {
  const s = await getPlatformSettings()
  return {
    announcement: s.announcement.active && s.announcement.message ? { message: s.announcement.message, tone: s.announcement.tone, linkUrl: s.announcement.linkUrl, linkLabel: s.announcement.linkLabel } : null,
    maintenance: s.maintenance.active && s.maintenance.message ? { message: s.maintenance.message } : null,
    communityRules: s.communityRules,
  }
}

export async function autoHoldThreshold() {
  return (await load())?.moderation?.autoHoldReports ?? DEFAULT_AUTO_HOLD_REPORTS
}

const notice = (max: number) => z.string().trim().max(max)

export const platformSettingsSchema = z
  .object({
    announcement: z
      .object({
        active: z.boolean(),
        message: notice(280),
        tone: z.enum(['info', 'success', 'warning']),
        linkUrl: z.union([httpsUrlSchema, z.string().regex(/^\/[a-z0-9/_-]*$/i, 'Use a CAIRN path such as /paths or a full https:// link.')]).nullable(),
        linkLabel: notice(40).nullable(),
      })
      .strict()
      .refine((a) => !a.active || a.message.length >= 5, { message: 'Write the announcement before turning it on.', path: ['message'] })
      .refine((a) => !a.linkUrl || Boolean(a.linkLabel), { message: 'Give the link a label.', path: ['linkLabel'] }),
    maintenance: z
      .object({ active: z.boolean(), message: notice(280) })
      .strict()
      .refine((m) => !m.active || m.message.length >= 5, { message: 'Write the maintenance notice before turning it on.', path: ['message'] }),
    communityRules: z.array(z.string().trim().min(3).max(200)).max(12),
    moderation: z.object({ autoHoldReports: z.number().int().min(2).max(20) }).strict(),
  })
  .strict()

export async function savePlatformSettings(admin: UserDocument, input: z.infer<typeof platformSettingsSchema>) {
  const before = await getPlatformSettings()
  await PlatformSettingsModel.updateOne(
    { key: 'platform' },
    { $set: { ...input, updatedBy: admin._id } },
    { upsert: true, runValidators: true },
  )
  const after = await getPlatformSettings()
  const changed = (['announcement', 'maintenance', 'communityRules', 'moderation'] as const).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
  return { settings: after, changed }
}
