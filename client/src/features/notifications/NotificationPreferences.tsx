import { type FormEvent, useMemo, useState } from 'react'
import { MultiChipGroup } from '@/components/ui/Chips'
import { Field, FormAlert, SelectField, SubmitButton, controlClass } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { browserTimeZone, weekdayShort } from '@/features/progress/progressApi'
import { formatRelativeDay, localToday } from '@/lib/dates'
import { useFormAction } from '@/lib/useFormAction'
import { useQuery } from '@/lib/useQuery'
import { type PreferenceKey, type Preferences, notificationsApi } from './notificationsApi'

const categories: Array<{ key: Exclude<PreferenceKey, 'email'>; label: string; hint: string }> = [
  { key: 'community', label: 'Community', hint: 'Replies, accepted answers, reactions and new followers.' },
  { key: 'learning', label: 'Learning progress', hint: 'Weekly goals met, courses, projects and milestones finished.' },
  { key: 'achievements', label: 'Achievements', hint: 'When you earn one.' },
  { key: 'reminders', label: 'Goal reminders', hint: 'Your planned learning time, and an evening nudge if today’s time goal is still open.' },
  { key: 'weeklySummary', label: 'Weekly summary', hint: 'A short look back at last week, each Monday.' },
  { key: 'partners', label: 'Accountability partners', hint: 'Requests, acceptances and encouragement.' },
]

function zones(current: string | null) {
  let list: string[] = []
  try {
    list = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
  } catch {
    list = []
  }
  const device = browserTimeZone()
  return [...new Set([...(current ? [current] : []), ...(device ? [device] : []), 'UTC', ...list])].sort()
}

function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-[0.8125rem] leading-relaxed text-ink-muted">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#142641]" />
    </label>
  )
}

function PreferencesForm({ initial }: { initial: Preferences }) {
  const { pending, formError, fieldErrors, run, check } = useFormAction()
  const [saved, setSaved] = useState(initial)
  const [prefs, setPrefs] = useState(initial.notifications)
  const [reminder, setReminder] = useState(initial.reminder)
  const [timezone, setTimezone] = useState(initial.timezone ?? browserTimeZone() ?? 'UTC')
  const [done, setDone] = useState(false)
  const zoneList = useMemo(() => zones(initial.timezone), [initial.timezone])
  const device = browserTimeZone()

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setDone(false)
    if (!check(reminder.enabled && reminder.days.length === 0 ? { days: 'Choose at least one day, or turn reminders off.' } : {})) return
    const result = await run(() => notificationsApi.savePreferences({ notifications: prefs, reminder, timezone }))
    if (result) {
      setSaved(result)
      setDone(true)
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-8">
      {formError && <FormAlert tone="error" title={formError} />}

      <fieldset>
        <legend className="text-sm font-semibold text-ink">In the app</legend>
        <div className="mt-1 divide-y divide-line">
          {categories.map((c) => (
            <Toggle key={c.key} label={c.label} hint={c.hint} checked={prefs[c.key]} onChange={(v) => setPrefs((p) => ({ ...p, [c.key]: v }))} />
          ))}
        </div>
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Notices about your own posts from moderators always arrive.</p>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">By email</legend>
        <Toggle
          label="Email reminders and weekly summaries"
          hint={
            initial.emailAvailable
              ? 'Also sends those two by email. Everything else stays in the app.'
              : 'Email isn’t set up on this CAIRN server yet, so nothing is emailed. In-app notifications work as normal.'
          }
          checked={prefs.email && initial.emailAvailable}
          disabled={!initial.emailAvailable}
          onChange={(v) => setPrefs((p) => ({ ...p, email: v }))}
        />
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">Planned learning time</legend>
        <Toggle
          label="Remind me at a set time"
          hint="Arrives shortly before the time you choose, on the days you choose, and not on days you’ve already met your goal."
          checked={reminder.enabled}
          onChange={(v) => setReminder((r) => ({ ...r, enabled: v }))}
        />
        <div className={`mt-3 grid gap-5 ${reminder.enabled ? '' : 'pointer-events-none opacity-50'}`} aria-disabled={!reminder.enabled}>
          <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <Field label="Time" error={fieldErrors['reminder.time']}>
              {(ids) => (
                <input
                  {...ids}
                  type="time"
                  name="time"
                  value={reminder.time}
                  step={300}
                  onChange={(e) => setReminder((r) => ({ ...r, time: e.target.value }))}
                  className={controlClass}
                  disabled={!reminder.enabled}
                />
              )}
            </Field>
            <SelectField
              label="Time zone"
              name="timezone"
              value={timezone}
              error={fieldErrors.timezone}
              hint={device && device !== timezone ? `This device is set to ${device.replace(/_/g, ' ')}.` : undefined}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {zoneList.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </SelectField>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">Days</p>
            <MultiChipGroup
              label="Days"
              options={weekdayShort.map((label, value) => ({ value: String(value), label }))}
              values={reminder.days.map(String)}
              onChange={(values) => setReminder((r) => ({ ...r, days: values.map(Number).sort() }))}
            />
            {(fieldErrors.days || fieldErrors['reminder.days']) && <p className="mt-2 text-sm text-danger">{fieldErrors.days ?? fieldErrors['reminder.days']}</p>}
          </div>
        </div>
        <p className="mt-3 text-[0.8125rem] text-ink-muted">
          Days, streaks and reminders all follow your time zone.
          {saved.nextReminder && ` Next reminder: ${formatRelativeDay(saved.nextReminder.date, localToday())} at ${saved.nextReminder.time}.`}
        </p>
      </fieldset>

      <div className="flex items-center gap-3">
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save notification settings
        </SubmitButton>
        {done && (
          <span role="status" className="text-sm text-success">
            Saved
          </span>
        )}
      </div>
    </form>
  )
}

export function NotificationPreferences() {
  const { status, data, error, retry } = useQuery('notification-preferences', (signal) => notificationsApi.preferences(signal))
  if (status === 'error') return <LoadError title="Your notification settings didn’t load" message={error?.message ?? 'Please try again.'} onRetry={retry} />
  if (!data) return <div role="status" aria-label="Loading" className="h-40 animate-pulse rounded-2xl bg-sunken" />
  return <PreferencesForm initial={data} />
}
