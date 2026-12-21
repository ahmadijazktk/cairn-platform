import { ArrowLeft, Bookmark, BookmarkCheck, Pencil, Play, RotateCw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { formatDate } from '@/features/community/meta'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { difficultyLabels, durationLabel, familyMeta, focusMeta, keyCheckLabels, practiceApi, practiceRoutes, typeLabels } from './practiceApi'
import type { SetDetail } from './types'

const message = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')

/** Link to the generator with this set's topics and settings filled in. */
function againLink(set: SetDetail['set']) {
  const p = new URLSearchParams()
  p.set('topics', set.topics.map((t) => t.label).slice(0, 12).join('|'))
  p.set('difficulty', set.settings.difficulty)
  p.set('count', String([5, 10, 15, 20].includes(set.settings.count) ? set.settings.count : 10))
  if (set.settings.families.length) p.set('families', set.settings.families.join(','))
  p.set('career', set.career ?? '')
  return `${practiceRoutes.create}?${p.toString()}`
}

function Overview({ data, onChange }: { data: SetDetail; onChange: (d: SetDetail) => void }) {
  const navigate = useNavigate()
  const location = useLocation() as { state?: { fresh?: boolean; reused?: boolean } }
  const { set, sessions } = data
  const open = sessions.find((s) => s.status === 'in-progress')
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const [title, setTitle] = useState(set.title)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const act = async (kind: string, action: () => Promise<void>) => {
    if (busy) return
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(null)
    }
  }
  const start = (fresh: boolean) =>
    act(fresh ? 'fresh' : 'start', async () => {
      const r = await practiceApi.start(set.id, fresh)
      navigate(practiceRoutes.session(r.sessionId))
    })
  const toggleSaved = () =>
    act('save', async () => {
      const r = await practiceApi.updateSet(set.id, { saved: !set.saved })
      onChange({ ...data, set: { ...set, saved: r.set.saved } })
    })
  const rename = (e: FormEvent) => {
    e.preventDefault()
    void act('rename', async () => {
      const r = await practiceApi.updateSet(set.id, { title: title.trim() })
      onChange({ ...data, set: { ...set, title: r.set.title } })
      setDialog(null)
    })
  }
  const remove = () =>
    act('delete', async () => {
      await practiceApi.deleteSet(set.id)
      navigate(practiceRoutes.home, { replace: true })
    })

  const minutes = set.exercises.reduce((sum, e) => sum + e.minutes, 0)
  const checked = set.exercises.filter((e) => e.keyCheck === 'independent' || e.keyCheck === 'executed').length

  return (
    <PageShell>
      <Link to={practiceRoutes.home} className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" />
        Practice
      </Link>

      {location.state?.reused && (
        <FormAlert tone="info" className="mt-6 max-w-[44rem]" title="You asked for this set a moment ago">
          Same topics and settings within 30 minutes, so here is that set again. No AI allowance was used.
        </FormAlert>
      )}

      <header className="mt-6 grid gap-8 border-b border-line pb-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <p className="text-[0.75rem] font-semibold tracking-wide text-lavender-ink uppercase">{set.origin === 'review' ? 'Review set · your missed questions' : 'Practice set'}</p>
          <h1 className="mt-2 text-[2rem] leading-tight font-semibold tracking-[-0.025em] text-balance text-ink md:text-[2.5rem]">{set.title}</h1>
          <p className="mt-3 text-[0.9375rem] text-ink-muted">
            {set.exerciseCount} exercises · {difficultyLabels[set.settings.difficulty]} · {durationLabel(set.settings.duration)}
            {set.settings.duration === 0 && ` · about ${minutes} min`}
            {set.origin === 'ai' && ` · ${focusMeta[set.settings.focus]}`}
          </p>
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Topics">
            {set.topics.map((t) => (
              <li key={t.label} className="rounded-md bg-lavender/12 px-2 py-0.5 text-[0.8125rem] text-lavender-ink">
                {t.label}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          {open ? (
            <>
              <Button size="lg" onClick={() => start(false)} disabled={busy !== null}>
                {busy === 'start' ? <Spinner /> : <Play aria-hidden />}
                Resume ({open.answered}/{set.exerciseCount})
              </Button>
              <Button size="lg" variant="secondary" onClick={() => start(true)} disabled={busy !== null}>
                {busy === 'fresh' ? <Spinner /> : <RotateCw aria-hidden />}
                Start over
              </Button>
            </>
          ) : (
            <Button size="lg" onClick={() => start(true)} disabled={busy !== null}>
              {busy === 'fresh' ? <Spinner /> : <Play aria-hidden />}
              {sessions.length ? 'Practise again' : 'Start practising'}
            </Button>
          )}
        </div>
      </header>

      {error && (
        <FormAlert tone="error" className="mt-6">
          {error}
        </FormAlert>
      )}

      <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="exercises-heading">
          <h2 id="exercises-heading" className="text-lg font-semibold text-ink">
            What’s inside
          </h2>
          <p className="mt-1 text-[0.875rem] text-ink-muted">Answers stay hidden until you practise.</p>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            {set.exercises.map((e, i) => (
              <li key={e.key} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 py-3.5 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto]">
                <span className="font-mono text-[0.8125rem] text-ink-muted">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] text-ink">{e.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-muted">
                    {typeLabels[e.type]} · {e.topics.join(', ')}
                  </span>
                </span>
                <span className="col-start-2 mt-1 flex items-center gap-2 text-[0.8125rem] text-ink-muted sm:col-start-3 sm:mt-0">
                  {difficultyLabels[e.difficulty]}
                  {(e.keyCheck === 'independent' || e.keyCheck === 'executed') && <ShieldCheck aria-label={keyCheckLabels[e.keyCheck] ?? ''} className="size-4 text-success" />}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-[40rem] text-[0.8125rem] leading-relaxed text-ink-muted">
            {set.origin === 'ai' ? (
              <>
                Written by AI ({set.model ?? 'unknown model'}).{' '}
                {checked > 0 && (
                  <>
                    <ShieldCheck aria-hidden className="inline size-3.5 align-[-2px] text-success" /> {checked} answer {checked === 1 ? 'key was' : 'keys were'} confirmed by an independent second check.{' '}
                  </>
                )}
                {set.discarded > 0 && `${set.discarded} generated exercise${set.discarded === 1 ? ' was' : 's were'} left out because ${set.discarded === 1 ? 'it' : 'they'} failed CAIRN’s checks. `}
                AI can still make mistakes: if something looks wrong, trust the explanation less than your sources.
              </>
            ) : (
              'Copies of questions you missed in earlier sessions. No AI was used to make this set.'
            )}
          </p>
        </section>

        <aside className="space-y-8">
          <section aria-labelledby="runs-heading">
            <h2 id="runs-heading" className="text-sm font-semibold text-ink">
              Your sessions
            </h2>
            {sessions.length ? (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {sessions.map((s) => (
                  <li key={s.id}>
                    <Link to={practiceRoutes.session(s.id)} className="-mx-2 flex items-baseline justify-between gap-3 rounded-md px-2 py-2.5 hover:bg-ink/[0.04]">
                      <span className="text-[0.875rem] text-ink">{formatDate(s.completedAt ?? s.startedAt)}</span>
                      <span className="text-[0.8125rem] text-ink-muted">
                        {s.status === 'in-progress' ? `In progress · ${s.answered}/${set.exerciseCount}` : s.scorePercent === null ? `${s.answered} answered` : `${s.scorePercent}%`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[0.875rem] text-ink-muted">Not practised yet.</p>
            )}
          </section>

          <section aria-label="Manage this set" className="space-y-1">
            <Button variant="ghost" size="sm" onClick={toggleSaved} disabled={busy !== null} aria-pressed={set.saved}>
              {set.saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
              {set.saved ? 'Saved to your sets' : 'Save to your sets'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDialog('rename')}>
              <Pencil aria-hidden />
              Rename
            </Button>
            {set.origin === 'ai' && (
              <Link to={againLink(set)} className="flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium text-ink-muted hover:bg-ink/5 hover:text-ink">
                <Sparkles aria-hidden className="size-4" />
                Generate new questions on these topics
              </Link>
            )}
            <button type="button" onClick={() => setDialog('delete')} className="flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium text-danger hover:bg-danger/8">
              <Trash2 aria-hidden className="size-4" />
              Delete set
            </button>
            {set.origin === 'ai' && set.settings.families.length > 0 && (
              <p className="px-4 pt-2 text-[0.75rem] text-ink-muted">Kinds: {set.settings.families.map((f) => familyMeta[f].label).join(', ')}</p>
            )}
          </section>
        </aside>
      </div>

      <Dialog open={dialog === 'rename'} onClose={() => setDialog(null)} title="Rename this set">
        <form onSubmit={rename} className="mt-4">
          <label htmlFor="set-title" className="text-sm font-medium text-ink">
            Name
          </label>
          <input
            id="set-title"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-2 block h-11 w-full rounded-lg bg-surface px-3.5 text-[0.9375rem] text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-lavender"
          />
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim() || busy === 'rename'}>
              {busy === 'rename' && <Spinner />}
              Save name
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title="Delete this set?"
        description={`The set and its ${sessions.length === 1 ? 'session' : `${sessions.length} sessions`} will be removed. Your topic statistics stay.`}
      >
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Keep it
          </Button>
          <Button onClick={remove} disabled={busy === 'delete'}>
            {busy === 'delete' && <Spinner />}
            Delete set
          </Button>
        </div>
      </Dialog>
    </PageShell>
  )
}

export function SetPage() {
  const { id = '' } = useParams()
  const { status, data, error, retry, replace } = useQuery(`practice-set:${id}`, (signal) => practiceApi.set(id, signal))
  usePageTitle(data?.set.title ?? 'Practice set')
  if (status === 'loading' || (data && data.set.id !== id))
    return (
      <PageShell>
        <div role="status" aria-label="Loading the set" className="animate-pulse space-y-5">
          <div className="h-5 w-24 rounded bg-sunken" />
          <div className="h-12 w-2/3 rounded-lg bg-sunken" />
          <div className="h-64 rounded-xl bg-sunken" />
        </div>
      </PageShell>
    )
  if (status === 'error' || !data)
    return (
      <PageShell>
        <LoadError title={error?.status === 404 ? 'This set isn’t available' : 'The set couldn’t load'} message={error?.message ?? 'Please try again.'} onRetry={retry} />
      </PageShell>
    )
  return <Overview key={id} data={data} onChange={replace} />
}
