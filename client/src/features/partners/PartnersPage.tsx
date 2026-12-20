import { HandHeart, Users } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner, SubmitButton, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { formatDate, timeAgo } from '@/features/community/meta'
import { PageShell } from '@/features/dashboard/PageShell'
import { plural } from '@/features/progress/progressApi'
import { ApiError } from '@/lib/api'
import { useFormAction } from '@/lib/useFormAction'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { type ActivePartner, type PartnersData, type PartnerMember, partnersApi, type SharedProgress } from './partnersApi'

const PRESETS = ['Keep going. You’ve got this.', 'Nice work this week!', 'Fancy a session today?', 'Proud of your progress.'] as const

function MemberLine({ member, children }: { member: PartnerMember; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={member.name} url={member.avatarUrl} size="sm" />
      <div className="min-w-0">
        <Link to={routes.communityMember(member.id)} className="block truncate text-[0.9375rem] font-medium text-ink hover:underline">
          {member.name}
        </Link>
        <p className="truncate text-[0.8125rem] text-ink-muted">{children ?? member.career?.title ?? 'Path not chosen'}</p>
      </div>
    </div>
  )
}

function progressLine(p: SharedProgress) {
  const parts = [p.currentStreak ? `${plural(p.currentStreak, 'day')} in a row` : p.longestStreak ? `no current streak (best ${plural(p.longestStreak, 'day')})` : 'no streak yet']
  parts.push(`${plural(p.week.activeDays, 'active day')} this week`)
  parts.push(plural(p.week.activities, 'activity', 'activities'))
  return parts.join(' · ')
}

function EncourageDialog({ partner, onClose, onSent }: { partner: ActivePartner; onClose: () => void; onSent: (d: PartnersData) => void }) {
  const { pending, formError, fieldErrors, run } = useFormAction()
  const [preset, setPreset] = useState<string>(PRESETS[0])
  const [custom, setCustom] = useState('')

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const result = await run(() => partnersApi.encourage(partner.id, preset === 'custom' ? custom.trim() : preset))
    if (result) {
      onSent(result)
      onClose()
    }
  }

  return (
    <Dialog open onClose={onClose} title={`Encourage ${partner.partner.name}`} description="They get a notification with your note. You can send one a day.">
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}
        <ChipGroup label="Message" options={[...PRESETS.map((p) => ({ value: p, label: p })), { value: 'custom', label: 'Write my own' }]} value={preset} onChange={setPreset} />
        {preset === 'custom' && (
          <TextField label="Your note" name="message" maxLength={140} value={custom} error={fieldErrors.message} onChange={(e) => setCustom(e.target.value)} placeholder="A sentence or two" />
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton pending={pending} pendingLabel="Sending…">
            Send encouragement
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  )
}

function ActiveRow({ p, onChange, onError }: { p: ActivePartner; onChange: (d: PartnersData) => void; onError: (m: string) => void }) {
  const [dialog, setDialog] = useState<'encourage' | 'end' | null>(null)
  const [busy, setBusy] = useState(false)

  const act = async (action: () => Promise<PartnersData>) => {
    setBusy(true)
    try {
      onChange(await action())
      setDialog(null)
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="py-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <MemberLine member={p.partner}>Partners since {formatDate(p.since)}</MemberLine>
        <div className="flex flex-wrap gap-1.5 sm:justify-end">
          <Button size="sm" variant="secondary" onClick={() => setDialog('encourage')} disabled={p.encouragedToday}>
            <HandHeart aria-hidden />
            {p.encouragedToday ? 'Encouraged today' : 'Encourage'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDialog('end')}>
            End
          </Button>
        </div>
      </div>

      <div className="mt-4 sm:pl-11">
        {p.progress ? (
          <>
            <p className="text-sm text-ink">{progressLine(p.progress)}</p>
            <p className="mt-1 text-[0.8125rem] text-ink-muted">
              {p.progress.activeToday ? 'Learned today.' : p.progress.lastActiveDate ? `Last learned ${timeAgo(`${p.progress.lastActiveDate}T12:00:00`)}.` : 'Nothing completed yet.'}{' '}
              {p.progress.week.goal
                ? p.progress.week.goal.met
                  ? 'Weekly goal met.'
                  : `Weekly goal: ${p.progress.week.goal.targetsMet} of ${p.progress.week.goal.targets} targets met so far.`
                : 'No weekly goal set.'}
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-muted">{p.partner.name} isn’t sharing progress right now.</p>
        )}
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[0.8125rem] text-ink-muted">
          <input type="checkbox" checked={p.iShare} disabled={busy} onChange={(e) => void act(() => partnersApi.share(p.id, e.target.checked))} className="size-4 accent-[#142641]" />
          Share my streak and weekly progress with {p.partner.name.split(' ')[0]}
        </label>
      </div>

      {dialog === 'encourage' && <EncourageDialog partner={p} onClose={() => setDialog(null)} onSent={onChange} />}
      <Dialog
        open={dialog === 'end'}
        onClose={() => setDialog(null)}
        title={`End your partnership with ${p.partner.name}?`}
        description="You’ll both stop seeing each other’s progress. They aren’t notified. You can send a new request later."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Keep partnership
          </Button>
          <Button onClick={() => void act(() => partnersApi.end(p.id))} disabled={busy}>
            {busy && <Spinner />}
            End partnership
          </Button>
        </div>
      </Dialog>
    </li>
  )
}

export function PartnersPage() {
  usePageTitle('Accountability partners')
  const { status, data, error, retry, replace } = useQuery('partners', (signal) => partnersApi.list(signal))
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const act = async (id: string, action: () => Promise<PartnersData>) => {
    setBusy(id)
    setMessage(null)
    try {
      replace(await action())
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PageShell>
      <header className="max-w-[44rem]">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Accountability partners</h1>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">
          Pair up with another learner to keep each other going. Partners see each other’s streak and how the week is going: active days, how many things were completed and whether the weekly goal is on track. Never what you studied, your notes or anything else private.
        </p>
      </header>

      {message && <FormAlert tone="error" title={message} className="mt-6" />}

      {status === 'error' ? (
        <LoadError className="mt-8" title="Partners didn’t load" message={error?.message ?? 'Please try again.'} onRetry={retry} />
      ) : !data ? (
        <div role="status" aria-label="Loading" className="mt-8 h-48 animate-pulse rounded-3xl bg-sunken" />
      ) : (
        <div className="mt-8 max-w-[46rem] space-y-10">
          {data.incoming.length > 0 && (
            <section aria-labelledby="incoming-heading">
              <h2 id="incoming-heading" className="font-semibold text-ink">
                Requests for you
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {data.incoming.map((r) => (
                  <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <MemberLine member={r.member}>Asked {timeAgo(r.createdAt)}</MemberLine>
                      {r.message && <p className="mt-2 text-sm text-ink sm:pl-11">“{r.message}”</p>}
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => void act(r.id, () => partnersApi.accept(r.id))} disabled={busy === r.id}>
                        {busy === r.id && <Spinner />}
                        Accept
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void act(r.id, () => partnersApi.decline(r.id))} disabled={busy === r.id}>
                        Decline
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[0.8125rem] text-ink-muted">Accepting shares your streak and weekly progress with them, and theirs with you. You can stop sharing at any time.</p>
            </section>
          )}

          <section aria-labelledby="active-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="active-heading" className="font-semibold text-ink">
                Your partners
              </h2>
              <p className="text-[0.8125rem] text-ink-muted">
                Up to {data.limit}, counting requests you’ve sent
              </p>
            </div>
            {data.active.length ? (
              <ul className="mt-1 divide-y divide-line">
                {data.active.map((p) => (
                  <ActiveRow key={p.id} p={p} onChange={replace} onError={setMessage} />
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-6">
                <Users aria-hidden className="size-5 text-ink-muted" strokeWidth={1.85} />
                <p className="text-sm leading-relaxed text-ink-muted">
                  No partners yet. Find someone on a similar path in the community, open their profile and choose “Ask to be partners”.
                </p>
                <ButtonLink to={routes.communityHub} size="sm" variant="secondary">
                  Browse the community
                </ButtonLink>
              </div>
            )}
          </section>

          {data.outgoing.length > 0 && (
            <section aria-labelledby="outgoing-heading">
              <h2 id="outgoing-heading" className="font-semibold text-ink">
                Waiting for an answer
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {data.outgoing.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-4">
                    <MemberLine member={r.member}>Sent {timeAgo(r.createdAt)}</MemberLine>
                    <Button size="sm" variant="ghost" onClick={() => void act(r.id, () => partnersApi.end(r.id))} disabled={busy === r.id}>
                      Withdraw
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </PageShell>
  )
}
