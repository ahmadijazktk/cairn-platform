import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, FolderGit2, Pencil, Plus, Share2, Star, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/Feedback'
import { FormAlert, SubmitButton, TextField } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { formatDate } from '@/features/projects/projectMeta'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useFormAction } from '@/lib/useFormAction'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { ExternalEntryDialog } from './ExternalEntryDialog'
import { portfolioApi, publicPortfolioUrl } from './portfolioApi'
import type { MyPortfolio, PortfolioEntry, PortfolioSettings } from './types'

/* ---------- Settings ---------- */

function SettingsForm({ settings, onSaved }: { settings: PortfolioSettings; onSaved: (settings: PortfolioSettings) => void }) {
  const [handle, setHandle] = useState(settings.handle ?? '')
  const [headline, setHeadline] = useState(settings.headline)
  const [isPublic, setIsPublic] = useState(settings.visibility === 'public')
  const [showLinks, setShowLinks] = useState(settings.showLinks)
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaved(false)
    const cleaned = handle.trim().toLowerCase()
    if (!check(isPublic && !cleaned ? { handle: 'Choose an address before making your portfolio public.' } : {})) return
    const result = await run(() =>
      portfolioApi.saveSettings({ handle: cleaned || null, headline: headline.trim(), visibility: isPublic ? 'public' : 'private', showLinks }),
    )
    if (result) {
      setHandle(result.settings.handle ?? '')
      setSaved(true)
      onSaved(result.settings)
    }
  }

  const liveUrl = settings.visibility === 'public' && settings.handle ? publicPortfolioUrl(settings.handle) : null
  const changed = () => setSaved(false)

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">Public page</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {liveUrl ? 'Your portfolio is public. Only projects you mark as public appear on it.' : 'Your portfolio is private. Nobody else can see it.'}
          </p>
        </div>
        {liveUrl && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void navigator.clipboard?.writeText(liveUrl).then(() => setCopied(true), () => setCopied(false))}
            >
              <Copy aria-hidden />
              {copied ? 'Link copied' : 'Copy link'}
            </Button>
            <ButtonLink to={`/u/${settings.handle}`} variant="secondary" size="sm">
              <ExternalLink aria-hidden />
              View
            </ButtonLink>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <TextField
          label="Address"
          name="handle"
          prefix="/u/"
          value={handle}
          maxLength={30}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => (setHandle(e.target.value), clearFieldError('handle'), changed())}
          error={fieldErrors.handle}
          hint="3–30 lower-case letters, numbers or hyphens."
        />
        <TextField
          label="Headline"
          name="headline"
          optional
          maxLength={120}
          placeholder="Frontend developer focused on accessible interfaces"
          value={headline}
          onChange={(e) => (setHeadline(e.target.value), changed())}
          error={fieldErrors.headline}
        />
      </div>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium text-ink">Who can see it</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[
            { value: false, title: 'Private', text: 'Only you, while you prepare it.' },
            { value: true, title: 'Public', text: 'Anyone with the link sees your public projects.' },
          ].map((option) => (
            <label
              key={option.title}
              className={cn(
                'flex cursor-pointer gap-3 rounded-xl px-4 py-3 ring-1 transition-colors',
                isPublic === option.value ? 'bg-sunken ring-ink/40' : 'ring-line hover:ring-line-strong',
              )}
            >
              <input type="radio" name="visibility" className="mt-1 accent-[var(--color-ink)]" checked={isPublic === option.value} onChange={() => (setIsPublic(option.value), changed())} />
              <span>
                <span className="block text-sm font-medium text-ink">{option.title}</span>
                <span className="block text-[0.8125rem] text-ink-muted">{option.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-5 flex items-start gap-3 text-sm text-ink">
        <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-ink)]" checked={showLinks} onChange={(e) => (setShowLinks(e.target.checked), changed())} />
        <span>
          Show the GitHub and LinkedIn links from my profile
          <span className="block text-[0.8125rem] text-ink-muted">Your email address is never shown.</span>
        </span>
      </label>

      {formError && (
        <FormAlert tone="error" className="mt-5">
          {formError}
        </FormAlert>
      )}
      {saved && (
        <FormAlert tone="success" className="mt-5">
          Settings saved.
        </FormAlert>
      )}
      <div className="mt-6 flex justify-end">
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save settings
        </SubmitButton>
      </div>
    </form>
  )
}

/* ---------- Entries ---------- */

interface EntryRowProps {
  entry: PortfolioEntry
  index: number
  count: number
  busy: boolean
  onPatch: (patch: { visibility?: 'private' | 'public'; featured?: boolean }) => void
  onMove: (delta: -1 | 1) => void
  onEdit: () => void
  onRemove: () => void
}

const iconButton =
  'flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:pointer-events-none disabled:opacity-35'

function EntryRow({ entry, index, count, busy, onPatch, onMove, onEdit, onRemove }: EntryRowProps) {
  const isPublic = entry.visibility === 'public'
  return (
    <li className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-muted">
          {entry.kind === 'cairn' ? 'CAIRN project' : 'Built elsewhere'}
          {entry.featured && <span className="ml-2 font-medium text-lavender-ink">Featured</span>}
        </p>
        <h3 className="mt-0.5 font-semibold tracking-[-0.015em] text-ink">{entry.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{entry.description}</p>
        <p className="mt-1.5 text-xs text-ink-muted">
          {[entry.repoUrl && 'Repository', entry.liveUrl && 'Live link', entry.images.length > 0 && `${entry.images.length} screenshot${entry.images.length === 1 ? '' : 's'}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button
          variant={isPublic ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={isPublic}
          disabled={busy}
          onClick={() => onPatch({ visibility: isPublic ? 'private' : 'public' })}
          className="w-[6.5rem]"
        >
          {isPublic ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
          {isPublic ? 'Public' : 'Private'}
        </Button>
        <button
          type="button"
          className={cn(iconButton, entry.featured && 'text-lavender-ink')}
          aria-pressed={entry.featured}
          aria-label={entry.featured ? `Stop featuring ${entry.title}` : `Feature ${entry.title}`}
          disabled={busy}
          onClick={() => onPatch({ featured: !entry.featured })}
        >
          <Star aria-hidden className={cn('size-4', entry.featured && 'fill-current')} />
        </button>
        {isPublic && (
          <Link to={`${routes.communityNew}?type=showcase&project=${entry.id}`} className={iconButton} aria-label={`Share ${entry.title} in the community`} title="Share in the community">
            <Share2 aria-hidden className="size-4" />
          </Link>
        )}
        <button type="button" className={iconButton} aria-label={`Move ${entry.title} up`} disabled={busy || index === 0} onClick={() => onMove(-1)}>
          <ArrowUp aria-hidden className="size-4" />
        </button>
        <button type="button" className={iconButton} aria-label={`Move ${entry.title} down`} disabled={busy || index === count - 1} onClick={() => onMove(1)}>
          <ArrowDown aria-hidden className="size-4" />
        </button>
        {entry.kind === 'cairn' && entry.project ? (
          <Link to={`${routes.project(entry.project.slug)}#submission`} className={iconButton} aria-label={`Edit the submission for ${entry.title}`}>
            <Pencil aria-hidden className="size-4" />
          </Link>
        ) : (
          <button type="button" className={iconButton} aria-label={`Edit ${entry.title}`} disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden className="size-4" />
          </button>
        )}
        <button type="button" className={iconButton} aria-label={`Remove ${entry.title} from your portfolio`} disabled={busy} onClick={onRemove}>
          <Trash2 aria-hidden className="size-4" />
        </button>
      </div>
    </li>
  )
}

/* ---------- Page ---------- */

/** The learner's portfolio: settings for the public page and the projects on it. No page builder, just choices. */
export function PortfolioEditorPage() {
  usePageTitle('Portfolio')
  const user = useCurrentUser()
  const portfolio = useQuery<MyPortfolio>(user.id, (signal) => portfolioApi.mine(signal))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<PortfolioEntry | 'new' | null>(null)
  const [removing, setRemoving] = useState<PortfolioEntry | null>(null)
  const data = portfolio.data

  async function act(action: (current: MyPortfolio) => Promise<MyPortfolio>) {
    if (busy || !data) return
    setBusy(true)
    setError(null)
    try {
      portfolio.replace(await action(data))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const withEntry = (current: MyPortfolio, entry: PortfolioEntry): MyPortfolio => ({
    ...current,
    entries: current.entries.some((e) => e.id === entry.id) ? current.entries.map((e) => (e.id === entry.id ? entry : e)) : [...current.entries, entry],
  })

  const move = (index: number, delta: -1 | 1) =>
    act(async (current) => {
      const ids = current.entries.map((e) => e.id)
      const [id] = ids.splice(index, 1)
      ids.splice(index + delta, 0, id!)
      const { entries } = await portfolioApi.reorder(ids)
      return { ...current, entries }
    })

  return (
    <PageShell>
      <div className="max-w-[44rem]">
        <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Portfolio</h1>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
          Choose which projects to show, in what order, and whether the page is public. Everything starts private.
        </p>
      </div>

      {portfolio.status === 'error' ? (
        <LoadError className="mt-8" title="Your portfolio didn’t load" message={portfolio.error.message} onRetry={portfolio.retry} />
      ) : !data ? (
        <div aria-busy className="card mt-8 h-64 animate-pulse" />
      ) : (
        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-6">
            <section aria-labelledby="entries">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="entries" className="font-semibold text-ink">
                    Projects
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-muted">Featured projects appear first on the public page, then the rest in this order.</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
                  <Plus aria-hidden />
                  Add from elsewhere
                </Button>
              </div>
              {error && (
                <FormAlert tone="error" className="mt-4">
                  {error}
                </FormAlert>
              )}
              {data.entries.length === 0 ? (
                <EmptyState icon={FolderGit2} title="No projects in your portfolio yet" className="mt-4">
                  Save a submission on a CAIRN project, or add something you built elsewhere with a repository or live link.
                </EmptyState>
              ) : (
                <ul className={cn('card mt-4 divide-y divide-line overflow-hidden', busy && 'opacity-70')}>
                  {data.entries.map((entry, index) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      index={index}
                      count={data.entries.length}
                      busy={busy}
                      onPatch={(patch) => void act(async (current) => withEntry(current, (await portfolioApi.update(entry.id, patch)).entry))}
                      onMove={(delta) => void move(index, delta)}
                      onEdit={() => setEditing(entry)}
                      onRemove={() => setRemoving(entry)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="available" className="card p-6">
              <h2 id="available" className="font-semibold text-ink">
                From your CAIRN projects
              </h2>
              {data.availableSubmissions.length === 0 ? (
                <p className="mt-1 text-sm text-ink-muted">
                  {data.entries.some((e) => e.kind === 'cairn') ? 'Every submission you’ve saved is already in your portfolio. ' : 'You haven’t saved a project submission yet. '}
                  <Link to={routes.projects} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    Go to your projects
                  </Link>
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {data.availableSubmissions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <Link to={routes.project(s.projectSlug)} className="font-medium text-ink hover:text-accent-ink">
                          {s.title}
                        </Link>
                        <p className="text-xs text-ink-muted">Submission updated {formatDate(s.updatedAt)}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          void act(async (current) => {
                            const { entry } = await portfolioApi.addSubmission(s.id)
                            return { ...withEntry(current, entry), availableSubmissions: current.availableSubmissions.filter((a) => a.id !== s.id) }
                          })
                        }
                      >
                        Add
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="min-w-0">
            <SettingsForm settings={data.settings} onSaved={(settings) => portfolio.replace({ ...data, settings })} />
          </aside>
        </div>
      )}

      <ExternalEntryDialog
        open={editing !== null}
        entry={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={(entry) => {
          if (data) portfolio.replace(withEntry(data, entry))
          setEditing(null)
        }}
      />
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove from your portfolio?"
        description={
          removing?.kind === 'cairn'
            ? 'Your submission and project progress are kept; you can add it back later.'
            : 'This project and its screenshots will be deleted from CAIRN.'
        }
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Keep it
          </Button>
          <Button
            onClick={() => {
              const entry = removing!
              setRemoving(null)
              void act(async () => {
                await portfolioApi.remove(entry.id)
                // A CAIRN project goes back to the list it can be added from.
                return portfolioApi.mine()
              })
            }}
          >
            Remove
          </Button>
        </div>
      </Dialog>
    </PageShell>
  )
}
