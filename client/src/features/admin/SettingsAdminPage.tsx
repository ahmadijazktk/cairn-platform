import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { FormAlert, SelectField, Spinner, TextAreaField, TextField } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi } from './adminApi'
import { AdminPage, EditorSection, LinesField } from './AdminParts'
import { cleanLines } from './adminFormat'
import { errorText } from './editorKit'
import type { PlatformSettings } from './types'

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#142641]" />
      {label}
    </label>
  )
}

function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const [s, setS] = useState(() => ({ ...initial, communityRules: initial.customRules ? initial.communityRules : [] }))
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setMessage(null)
    try {
      const { settings } = await adminApi.saveSettings({
        announcement: { ...s.announcement, linkUrl: s.announcement.linkUrl?.trim() || null, linkLabel: s.announcement.linkLabel?.trim() || null },
        maintenance: s.maintenance,
        communityRules: cleanLines(s.communityRules),
        moderation: { autoHoldReports: Number(s.moderation.autoHoldReports) },
      })
      setS({ ...settings, communityRules: settings.customRules ? settings.communityRules : [] })
      setMessage({ tone: 'success', text: 'Settings saved. Notices appear for everyone on their next page load.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  const a = s.announcement
  return (
    <form onSubmit={save} className="space-y-6">
      <EditorSection title="Announcement" description="A short banner at the top of every page, for everyone. Keep it to one sentence.">
        <Toggle label="Show the announcement" checked={a.active} onChange={(v) => setS({ ...s, announcement: { ...a, active: v } })} />
        <TextAreaField label="Message" maxLength={280} rows={2} value={a.message} onChange={(e) => setS({ ...s, announcement: { ...a, message: e.target.value } })} />
        <div className="grid gap-5 sm:grid-cols-3">
          <SelectField label="Tone" value={a.tone} onChange={(e) => setS({ ...s, announcement: { ...a, tone: e.target.value as typeof a.tone } })}>
            <option value="info">Information</option>
            <option value="success">Good news</option>
            <option value="warning">Warning</option>
          </SelectField>
          <TextField label="Link" optional hint="A CAIRN path such as /projects, or a full https:// link." value={a.linkUrl ?? ''} onChange={(e) => setS({ ...s, announcement: { ...a, linkUrl: e.target.value } })} />
          <TextField label="Link label" optional maxLength={40} value={a.linkLabel ?? ''} onChange={(e) => setS({ ...s, announcement: { ...a, linkLabel: e.target.value } })} />
        </div>
      </EditorSection>
      <EditorSection title="Maintenance notice" description="Tells people ahead of planned downtime. It is only a notice: it does not switch anything off.">
        <Toggle label="Show the maintenance notice" checked={s.maintenance.active} onChange={(v) => setS({ ...s, maintenance: { ...s.maintenance, active: v } })} />
        <TextAreaField label="Message" maxLength={280} rows={2} value={s.maintenance.message} onChange={(e) => setS({ ...s, maintenance: { ...s.maintenance, message: e.target.value } })} />
      </EditorSection>
      <EditorSection title="Community" description="Rules shown beside the community feed, and when reported content is held for review.">
        <LinesField label="Community rules" value={s.communityRules} onChange={(v) => setS({ ...s, communityRules: v })} hint="One rule per line. Leave empty to use CAIRN’s default rules." rows={5} optional />
        <TextField
          label="Hold content after this many open reports"
          type="number"
          min={2}
          max={20}
          hint="Content reported by this many different members is hidden until a moderator reviews it."
          value={s.moderation.autoHoldReports}
          onChange={(e) => setS({ ...s, moderation: { autoHoldReports: Number(e.target.value) } })}
          className="max-w-xs"
        />
      </EditorSection>
      <p className="text-sm leading-relaxed text-ink-muted">
        Notification wording, AI limits and email are configured in code and server environment variables, not here. Members’ own notification preferences are private to them.
      </p>
      {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
      <Button type="submit" aria-disabled={pending || undefined}>
        {pending ? 'Saving…' : 'Save settings'}
      </Button>
    </form>
  )
}

export function SettingsAdminPage() {
  usePageTitle('Platform settings')
  const settings = useQuery('admin-settings', (signal) => adminApi.settings(signal))
  return (
    <AdminPage title="Platform settings" description="Site-wide notices and community moderation. Every change is recorded in the audit log.">
      {settings.status === 'error' ? (
        <LoadError title="Settings didn’t load" message={settings.error.message} onRetry={settings.retry} />
      ) : !settings.data ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      ) : (
        <SettingsForm initial={settings.data.settings} />
      )}
    </AdminPage>
  )
}
