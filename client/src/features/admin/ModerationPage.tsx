import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { EmptyState } from '@/components/ui/Feedback'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { communityApi } from '@/features/community/communityApi'
import { reportReasonLabels, timeAgo } from '@/features/community/meta'
import type { ReportItem } from '@/features/community/types'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { can } from './access'
import { AdminPage, Pill } from './AdminParts'
import { UserDialog } from './UsersPage'
import { ImageGallery } from '@/features/community/attachments/ImageGallery'

type Action = 'hide' | 'remove' | 'restore' | 'dismiss'
type Status = 'open' | 'actioned' | 'dismissed'
const statusLabel = { visible: 'Visible', hidden: 'Hidden', removed: 'Removed', deleted: 'Deleted by author' }
const actionPast: Record<Action, string> = { hide: 'Hidden', remove: 'Removed', restore: 'Restored', dismiss: 'Reports dismissed' }

function QueueItem({ item, onDone, onOpenAuthor }: { item: ReportItem; onDone: (message: string) => void; onOpenAuthor?: () => void }) {
  const [busy, setBusy] = useState<Action | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  async function act(action: Action) {
    setBusy(action)
    setError(null)
    try {
      const r = await communityApi.moderate(item.targetType, item.targetId, action, note.trim())
      onDone(`${actionPast[action]}; ${r.reportsResolved} report${r.reportsResolved === 1 ? '' : 's'} resolved.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That action didn’t save.')
      setBusy(null)
    }
  }
  const gone = item.contentStatus === 'deleted'
  const decided = item.resolution
  return (
    <li className="py-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="flex flex-wrap items-center gap-2 text-ink-muted">
          <span className="font-medium text-ink">{item.targetType === 'post' ? 'Post' : 'Reply'}</span>
          <span>by</span>
          {onOpenAuthor && item.author.accountStatus !== 'deleted' ? (
            <button type="button" onClick={onOpenAuthor} className="font-medium text-ink underline underline-offset-2">
              {item.author.name}
            </button>
          ) : (
            <span className="text-ink">{item.author.name}</span>
          )}
          {item.author.accountStatus !== 'active' && <Pill value={item.author.accountStatus === 'suspended' ? 'suspended' : 'archived'} label={item.author.accountStatus} />}
          <span>· {statusLabel[item.contentStatus]}</span>
        </p>
        <p className="text-ink-muted">
          {item.reports.length} report{item.reports.length === 1 ? '' : 's'} · latest {timeAgo(item.latestAt)}
        </p>
      </div>
      {item.author.history.reports > item.reports.length && (
        <p className="mt-1 text-xs text-ink-muted">
          This member has been reported {item.author.history.reports} times in total; {item.author.history.actioned} upheld.
        </p>
      )}
      {item.title && <h2 className="mt-2 font-semibold text-ink">{item.title}</h2>}
      {item.excerpt && <p className="mt-1 text-[0.9375rem] leading-relaxed break-words text-ink-muted">{item.excerpt}</p>}
      <ImageGallery images={item.images ?? []} size="reply" label="Image attached to the reported content" className="mt-3" />
      {item.postId && !gone && (
        <Link to={routes.communityPost(item.postId)} className="mt-1 inline-block text-sm font-medium text-ink underline underline-offset-2">
          Open in context
        </Link>
      )}
      <ul className="mt-3 space-y-1 text-sm">
        {item.reports.map((r) => (
          <li key={r.id} className="break-words text-ink-muted">
            <span className="text-ink">{reportReasonLabels[r.reason]}</span>
            {r.details && `: “${r.details}”`} · {r.reporter}, {timeAgo(r.createdAt)}
          </li>
        ))}
      </ul>
      {decided && (
        <p className="mt-3 rounded-lg bg-sunken px-3 py-2 text-sm text-ink-muted">
          <span className="text-ink">{decided.action ? actionPast[decided.action] : 'Resolved'}</span>
          {decided.by && ` by ${decided.by}`} · {timeAgo(decided.at)}
          {decided.note && <span className="block">Note: {decided.note}</span>}
        </p>
      )}
      {!gone && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="sr-only">Note for this decision</span>
            <input
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note for the record (optional; shown to the author for removals)"
              className="h-10 w-full rounded-lg bg-surface px-3 text-sm text-ink ring-1 ring-line outline-none placeholder:text-ink-muted/70 focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {item.contentStatus !== 'hidden' && (
              <Button size="sm" variant="secondary" aria-disabled={busy !== null || undefined} onClick={() => void act('hide')}>
                {busy === 'hide' ? 'Hiding…' : 'Hide for review'}
              </Button>
            )}
            {item.contentStatus !== 'removed' && (
              <Button size="sm" aria-disabled={busy !== null || undefined} onClick={() => void act('remove')}>
                {busy === 'remove' ? 'Removing…' : 'Remove'}
              </Button>
            )}
            {item.contentStatus !== 'visible' && (
              <Button size="sm" variant="secondary" aria-disabled={busy !== null || undefined} onClick={() => void act('restore')}>
                {busy === 'restore' ? 'Restoring…' : 'Restore'}
              </Button>
            )}
            {!decided && (
              <Button size="sm" variant="ghost" aria-disabled={busy !== null || undefined} onClick={() => void act('dismiss')}>
                {busy === 'dismiss' ? 'Dismissing…' : 'Dismiss reports'}
              </Button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </li>
  )
}

/** The report queue for moderators and admins, with resolved reports kept as history. */
export function ModerationPage() {
  usePageTitle('Moderation')
  const viewer = useCurrentUser()
  const [status, setStatus] = useState<Status>('open')
  const [type, setType] = useState<'' | 'post' | 'comment'>('')
  const queue = useQuery(`reports:${status}:${type}`, (signal) => communityApi.reportQueue(status, type, signal))
  const [notice, setNotice] = useState<string | null>(null)
  const [author, setAuthor] = useState<string | null>(null)
  const canAccounts = can(viewer, 'users.view')

  return (
    <AdminPage
      title="Moderation"
      description={`Content reported by members, most reported first. Content is hidden automatically once it has enough open reports (an admin sets the number in Settings) until someone here decides. Every decision is recorded in the audit log.`}
    >
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <ChipGroup
          label="Report status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'actioned', label: 'Actioned' },
            { value: 'dismissed', label: 'Dismissed' },
          ]}
        />
        <ChipGroup
          label="Content type"
          value={type}
          onChange={setType}
          options={[
            { value: '', label: 'All' },
            { value: 'post', label: 'Posts' },
            { value: 'comment', label: 'Replies' },
          ]}
        />
      </div>
      {notice && (
        <FormAlert tone="success" className="mt-6">
          {notice}
        </FormAlert>
      )}
      <div className={cn('mx-auto max-w-[56rem]', queue.status === 'loading' && queue.data && 'opacity-60')}>
        {queue.status === 'error' ? (
          <LoadError className="mt-6" title="The queue didn’t load" message={queue.error.message} onRetry={queue.retry} />
        ) : !queue.data ? (
          <p role="status" className="mt-6 flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Loading reports…
          </p>
        ) : queue.data.items.length === 0 ? (
          <EmptyState icon={ShieldCheck} title={status === 'open' ? 'Nothing to review' : 'Nothing here'} className="mt-6">
            {status === 'open' ? 'New reports from members will appear here.' : 'Resolved reports appear here with the decision and who made it.'}
          </EmptyState>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {queue.data.items.map((item) => (
              <QueueItem
                key={`${item.targetType}:${item.targetId}`}
                item={item}
                onOpenAuthor={canAccounts ? () => setAuthor(item.author.id) : undefined}
                onDone={(message) => {
                  setNotice(message)
                  queue.retry()
                }}
              />
            ))}
          </ul>
        )}
      </div>
      {author && <UserDialog key={author} id={author} onClose={() => setAuthor(null)} onChanged={queue.retry} />}
    </AdminPage>
  )
}
