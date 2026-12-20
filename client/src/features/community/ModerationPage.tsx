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
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { communityApi } from './communityApi'
import { reportReasonLabels, timeAgo } from './meta'
import type { ReportItem } from './types'

type Action = 'hide' | 'remove' | 'restore' | 'dismiss'
const statusLabel = { visible: 'Visible', hidden: 'Hidden', removed: 'Removed', deleted: 'Deleted by author' }

function QueueItem({ item, onDone }: { item: ReportItem; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState<Action | null>(null)
  const [error, setError] = useState<string | null>(null)
  async function act(action: Action) {
    setBusy(action)
    setError(null)
    try {
      const r = await communityApi.moderate(item.targetType, item.targetId, action)
      onDone(`${action === 'dismiss' ? 'Reports dismissed' : `Content ${action === 'restore' ? 'restored' : action === 'hide' ? 'hidden' : 'removed'}`}; ${r.reportsResolved} report(s) resolved.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That action didn’t save.')
      setBusy(null)
    }
  }
  const gone = item.contentStatus === 'deleted'
  return (
    <li className="py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="text-ink-muted">
          <span className="font-medium text-ink">{item.targetType === 'post' ? 'Post' : 'Reply'}</span> by {item.author.name} · {statusLabel[item.contentStatus]}
        </p>
        <p className="text-ink-muted">{item.reports.length} report{item.reports.length === 1 ? '' : 's'} · latest {timeAgo(item.latestAt)}</p>
      </div>
      {item.title && <h2 className="mt-2 font-semibold text-ink">{item.title}</h2>}
      {item.excerpt && <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-muted">{item.excerpt}</p>}
      {item.postId && !gone && (
        <Link to={routes.communityPost(item.postId)} className="mt-1 inline-block text-sm font-medium text-ink underline underline-offset-2">
          Open in context
        </Link>
      )}
      <ul className="mt-3 space-y-1 text-sm">
        {item.reports.map((r) => (
          <li key={r.id} className="text-ink-muted">
            <span className="text-ink">{reportReasonLabels[r.reason]}</span>
            {r.details && `: “${r.details}”`} · {r.reporter}, {timeAgo(r.createdAt)}
          </li>
        ))}
      </ul>
      {!gone && (
        <div className="mt-4 flex flex-wrap gap-2">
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
          <Button size="sm" variant="ghost" aria-disabled={busy !== null || undefined} onClick={() => void act('dismiss')}>
            {busy === 'dismiss' ? 'Dismissing…' : 'Dismiss reports'}
          </Button>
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

/** The report queue, for administrators. */
export function ModerationPage() {
  usePageTitle('Moderation')
  const user = useCurrentUser()
  const [status, setStatus] = useState<'open' | 'actioned' | 'dismissed'>('open')
  const queue = useQuery(user.role === 'admin' ? `reports:${status}` : null, (signal) => communityApi.reportQueue(status, signal))
  const [notice, setNotice] = useState<string | null>(null)

  if (user.role !== 'admin')
    return (
      <PageShell>
        <p className="py-16 text-center text-ink-muted">Moderation is available to CAIRN administrators only.</p>
      </PageShell>
    )

  return (
    <PageShell>
      <div className="mx-auto max-w-[52rem]">
        <p className="text-sm text-ink-muted">
          <Link to={routes.communityHub} className="hover:text-ink">
            Community
          </Link>
        </p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Moderation</h1>
        <p className="mt-2 text-[0.9375rem] text-ink-muted">Content reported by members, most reported first. Content with three open reports is hidden automatically until you decide.</p>
        <ChipGroup
          label="Report status"
          className="mt-6"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'actioned', label: 'Actioned' },
            { value: 'dismissed', label: 'Dismissed' },
          ]}
        />
        {notice && (
          <FormAlert tone="success" className="mt-6">
            {notice}
          </FormAlert>
        )}
        {queue.status === 'error' ? (
          <LoadError className="mt-6" title="The queue didn’t load" message={queue.error.message} onRetry={queue.retry} />
        ) : !queue.data ? (
          <p role="status" className="mt-6 flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Loading reports…
          </p>
        ) : queue.data.items.length === 0 ? (
          <EmptyState icon={ShieldCheck} title={status === 'open' ? 'Nothing to review' : 'Nothing here'} className="mt-6">
            {status === 'open' ? 'New reports from members will appear here.' : 'Resolved reports appear here.'}
          </EmptyState>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {queue.data.items.map((item) => (
              <QueueItem
                key={`${item.targetType}:${item.targetId}`}
                item={item}
                onDone={(message) => {
                  setNotice(message)
                  queue.retry()
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  )
}
